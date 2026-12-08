import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const NEXT_DIR = path.resolve(process.cwd(), '.next');
const SERVER_APP_DIR = path.join(NEXT_DIR, 'server', 'app');
const GZIP_BUDGET_KB = 170;

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function getChunkSizes(relFile) {
  const normalized = relFile.replace(/^\/+/, '');
  const fullPath = path.join(NEXT_DIR, normalized);
  if (!fs.existsSync(fullPath)) return { raw: 0, gzip: 0 };
  const buf = fs.readFileSync(fullPath);
  return {
    raw: buf.length,
    gzip: zlib.gzipSync(buf, { level: 9 }).length,
  };
}

function walkRoutes(dir, baseDir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkRoutes(full, baseDir));
    } else if (entry.name === 'page_client-reference-manifest.js' || entry.name === 'build-manifest.json') {
      results.push({ full, dir, name: entry.name, relDir: path.relative(baseDir, dir) });
    }
  }
  return results;
}

function toPublicRoute(relDir) {
  const cleaned = relDir
    .replace(/\\/g, '/')
    .split('/')
    .filter((seg) => seg && seg !== 'page' && !(seg.startsWith('(') && seg.endsWith(')')))
    .join('/');
  return cleaned ? `/${cleaned}` : '/';
}

function main() {
  if (!fs.existsSync(NEXT_DIR)) {
    console.error('Missing .next build output. Run `npm run build` first.');
    process.exit(1);
  }

  const rootManifestPath = path.join(NEXT_DIR, 'build-manifest.json');
  const rootManifest = fs.existsSync(rootManifestPath) ? readJson(rootManifestPath) : {};
  const sharedRootFiles = new Set([
    ...(rootManifest.rootMainFiles ?? []),
    ...(rootManifest.polyfillFiles ?? []),
  ]);

  let sharedRaw = 0;
  let sharedGzip = 0;
  for (const file of sharedRootFiles) {
    const { raw, gzip } = getChunkSizes(file);
    sharedRaw += raw;
    sharedGzip += gzip;
  }

  // Extract route-specific initial chunks from Next 16 build manifests under .next/server/app
  const found = walkRoutes(SERVER_APP_DIR, SERVER_APP_DIR);
  const routeMap = new Map();

  for (const item of found) {
    if (item.name !== 'build-manifest.json') continue;
    const route = toPublicRoute(item.relDir);
    if (
      route.startsWith('/_not-found') ||
      route.startsWith('/_global-error') ||
      route.startsWith('/api/')
    ) {
      continue;
    }

    const manifest = readJson(item.full);
    const routeChunks = new Set([
      ...sharedRootFiles,
      ...(manifest.rootMainFiles ?? []),
      ...(manifest.polyfillFiles ?? []),
      ...(manifest.lowPriorityFiles ?? []).filter((f) => f.endsWith('.js')),
    ]);

    // Also inspect sibling client-reference-manifest for initial page client chunks
    const clientRefPath = path.join(path.dirname(item.dir), 'page_client-reference-manifest.js');
    if (fs.existsSync(clientRefPath)) {
      const content = fs.readFileSync(clientRefPath, 'utf8');
      const matches = content.match(/static\/chunks\/[A-Za-z0-9._-]+\.js/g) ?? [];
      for (const m of matches) {
        routeChunks.add(m);
      }
    }

    let raw = 0;
    let gzip = 0;
    for (const chunk of routeChunks) {
      const sizes = getChunkSizes(chunk);
      raw += sizes.raw;
      gzip += sizes.gzip;
    }

    routeMap.set(route, {
      route,
      chunks: routeChunks.size,
      rawKb: +(raw / 1024).toFixed(1),
      gzipKb: +(gzip / 1024).toFixed(1),
      overBudget: gzip / 1024 > GZIP_BUDGET_KB,
    });
  }

  // Fallback: inspect app-paths-manifest.json if route build-manifests are structured at top level
  const appPathsPath = path.join(NEXT_DIR, 'server', 'app-paths-manifest.json');
  if (fs.existsSync(appPathsPath)) {
    const appPaths = readJson(appPathsPath);
    for (const key of Object.keys(appPaths)) {
      if (!key.endsWith('/page')) continue;
      const route = toPublicRoute(key.replace(/\/page$/, ''));
      if (route.startsWith('/_not-found') || route.startsWith('/_global-error') || route.startsWith('/_design')) {
        continue;
      }
      if (!routeMap.has(route)) {
        const clientRefPath = path.join(SERVER_APP_DIR, ...key.split('/').slice(0, -1), 'page_client-reference-manifest.js');
        const routeChunks = new Set([...sharedRootFiles]);
        if (fs.existsSync(clientRefPath)) {
          const content = fs.readFileSync(clientRefPath, 'utf8');
          const matches = content.match(/static\/chunks\/[A-Za-z0-9._-]+\.js/g) ?? [];
          for (const m of matches) routeChunks.add(m);
        }
        let raw = 0;
        let gzip = 0;
        for (const chunk of routeChunks) {
          const sizes = getChunkSizes(chunk);
          raw += sizes.raw;
          gzip += sizes.gzip;
        }
        routeMap.set(route, {
          route,
          chunks: routeChunks.size,
          rawKb: +(raw / 1024).toFixed(1),
          gzipKb: +(gzip / 1024).toFixed(1),
          overBudget: gzip / 1024 > GZIP_BUDGET_KB,
        });
      }
    }
  }

  const rows = Array.from(routeMap.values()).sort((a, b) => a.route.localeCompare(b.route));

  console.log('\nDIANO Client — Per-Route Initial JS Bundle Report (Next.js 16 Turbopack)');
  console.log(`Shared root JS: ${(sharedRaw / 1024).toFixed(1)} KB raw | ${(sharedGzip / 1024).toFixed(1)} KB gzip`);
  console.log(`Budget threshold: ${GZIP_BUDGET_KB} KB gzip per route\n`);
  console.log('| Route | Chunks | Raw JS (KB) | Initial JS Gzip (KB) | Status |');
  console.log('|---|---:|---:|---:|---|');
  for (const r of rows) {
    console.log(
      `| ${r.route} | ${r.chunks} | ${r.rawKb.toFixed(1)} | ${r.gzipKb.toFixed(1)} | ${r.overBudget ? 'OVER (>170 KB)' : 'OK'} |`
    );
  }
  console.log('');
}

main();
