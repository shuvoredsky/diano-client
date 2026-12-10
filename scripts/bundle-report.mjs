import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';

const NEXT_DIR = path.resolve(process.cwd(), '.next');
const SERVER_APP_DIR = path.join(NEXT_DIR, 'server', 'app');
const GZIP_BUDGET_KB = 200;

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function normalizeChunk(relFile) {
  return String(relFile ?? '')
    .replace(/^\/+/, '')
    .replace(/^_next\//, '');
}

function getChunkSizes(relFile) {
  const normalized = normalizeChunk(relFile);
  if (!normalized.endsWith('.js')) return { raw: 0, gzip: 0 };
  const fullPath = path.join(NEXT_DIR, normalized);
  if (!fs.existsSync(fullPath)) return { raw: 0, gzip: 0 };
  const buf = fs.readFileSync(fullPath);
  return {
    raw: buf.length,
    gzip: zlib.gzipSync(buf, { level: 9 }).length,
  };
}

function sumChunks(chunkSet) {
  let raw = 0;
  let gzip = 0;
  for (const chunk of chunkSet) {
    const sizes = getChunkSizes(chunk);
    raw += sizes.raw;
    gzip += sizes.gzip;
  }
  return { rawKb: +(raw / 1024).toFixed(1), gzipKb: +(gzip / 1024).toFixed(1) };
}

function toPublicRoute(relDir) {
  const cleaned = relDir
    .replace(/\\/g, '/')
    .split('/')
    .filter((seg) => seg && seg !== 'page' && !(seg.startsWith('(') && seg.endsWith(')')))
    .join('/');
  return cleaned ? `/${cleaned}` : '/';
}

function parseRscManifest(clientRefPath) {
  if (!fs.existsSync(clientRefPath)) return { initial: new Set(), lazy: new Set() };
  const code = fs.readFileSync(clientRefPath, 'utf8');
  const ctx = { globalThis: {} };
  vm.runInNewContext(code, ctx);
  const manifest = Object.values(ctx.globalThis.__RSC_MANIFEST ?? {})[0];
  if (!manifest) return { initial: new Set(), lazy: new Set() };

  const initial = new Set();
  const allReferenced = new Set();

  // Official Next.js 16 initial entry JS files (layouts + page entries, excluding error/not-found fallbacks)
  for (const [entryKey, files] of Object.entries(manifest.entryJSFiles ?? {})) {
    if (
      entryKey.includes('/error') ||
      entryKey.includes('/not-found') ||
      entryKey.includes('global-error')
    ) {
      continue;
    }
    for (const f of files ?? []) {
      const norm = normalizeChunk(f);
      if (norm.endsWith('.js')) initial.add(norm);
    }
  }

  // All client-referenced chunks (includes async/dynamic/deferred client modules)
  for (const mod of Object.values(manifest.clientModules ?? {})) {
    for (const f of mod?.chunks ?? []) {
      const norm = normalizeChunk(f);
      if (norm.endsWith('.js')) allReferenced.add(norm);
    }
  }

  // Fallback regex for any additional static/chunks/*.js referenced by dynamic loaders
  const regexMatches = code.match(/static\/chunks\/[A-Za-z0-9._-]+\.js/g) ?? [];
  for (const m of regexMatches) {
    allReferenced.add(normalizeChunk(m));
  }

  const lazy = new Set();
  for (const chunk of allReferenced) {
    if (!initial.has(chunk)) lazy.add(chunk);
  }

  return { initial, lazy };
}

function main() {
  if (!fs.existsSync(NEXT_DIR)) {
    console.error('Missing .next build output. Run `npm run build` first.');
    process.exit(1);
  }

  const rootManifestPath = path.join(NEXT_DIR, 'build-manifest.json');
  const rootManifest = fs.existsSync(rootManifestPath) ? readJson(rootManifestPath) : {};
  const sharedRootFiles = new Set(
    [...(rootManifest.rootMainFiles ?? []), ...(rootManifest.polyfillFiles ?? [])]
      .map(normalizeChunk)
      .filter((f) => f.endsWith('.js'))
  );

  const shared = sumChunks(sharedRootFiles);
  const appPathsPath = path.join(NEXT_DIR, 'server', 'app-paths-manifest.json');
  const appPaths = fs.existsSync(appPathsPath) ? readJson(appPathsPath) : {};

  const rows = [];
  for (const key of Object.keys(appPaths)) {
    if (!key.endsWith('/page')) continue;
    const route = toPublicRoute(key.replace(/\/page$/, ''));
    if (
      route.startsWith('/_not-found') ||
      route.startsWith('/_global-error') ||
      route.startsWith('/_design')
    ) {
      continue;
    }

    const clientRefPath = path.join(
      SERVER_APP_DIR,
      ...key.split('/').slice(0, -1),
      'page_client-reference-manifest.js'
    );
    const { initial, lazy } = parseRscManifest(clientRefPath);

    const initialSet = new Set([...sharedRootFiles, ...initial]);
    const lazySet = new Set([...lazy].filter((c) => !initialSet.has(c)));

    const initialSizes = sumChunks(initialSet);
    const lazySizes = sumChunks(lazySet);
    const appOnlyInitialGzip = +(initialSizes.gzipKb - shared.gzipKb).toFixed(1);

    rows.push({
      route,
      initialChunks: initialSet.size,
      initialGzipKb: initialSizes.gzipKb,
      appOnlyGzipKb: Math.max(0, appOnlyInitialGzip),
      lazyGzipKb: lazySizes.gzipKb,
      overBudget: initialSizes.gzipKb > GZIP_BUDGET_KB,
    });
  }

  rows.sort((a, b) => a.route.localeCompare(b.route));

  console.log('\nDIANO Client — Per-Route Initial vs Lazy JS Bundle Report (Next.js 16 Turbopack)');
  console.log(`Shared root JS (Next.js 16 + React 19): ${shared.rawKb.toFixed(1)} KB raw | ${shared.gzipKb.toFixed(1)} KB gzip`);
  console.log(`Initial JS budget threshold: ${GZIP_BUDGET_KB} KB gzip per route\n`);
  console.log('| Route | Initial Chunks | Initial JS Gzip (KB) | App-Only Initial (KB) | Lazy JS Gzip (KB) | Status |');
  console.log('|---|---:|---:|---:|---:|---|');
  for (const r of rows) {
    console.log(
      `| ${r.route} | ${r.initialChunks} | ${r.initialGzipKb.toFixed(1)} | ${r.appOnlyGzipKb.toFixed(1)} | ${r.lazyGzipKb.toFixed(1)} | ${r.overBudget ? `OVER (>${GZIP_BUDGET_KB} KB)` : 'OK'} |`
    );
  }
  console.log('');
}

main();
