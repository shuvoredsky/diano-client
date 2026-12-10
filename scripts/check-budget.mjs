import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';

const NEXT_DIR = path.resolve(process.cwd(), '.next');
const SERVER_APP_DIR = path.join(NEXT_DIR, 'server', 'app');
const CONFIG_PATH = path.resolve(process.cwd(), 'config', 'bundle-budgets.json');

const budgetConfig = fs.existsSync(CONFIG_PATH)
  ? JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'))
  : { defaults: { publicMaxKb: 200, transactionalMaxKb: 250 }, overrides: {} };

const PUBLIC_BUDGET_KB = budgetConfig.defaults?.publicMaxKb ?? 200;
const TRANSACTIONAL_BUDGET_KB = budgetConfig.defaults?.transactionalMaxKb ?? 250;

function isTransactionalRoute(route) {
  return (
    route.startsWith('/cart') ||
    route.startsWith('/checkout') ||
    route.startsWith('/track-order') ||
    route.startsWith('/account') ||
    route.startsWith('/login') ||
    route.startsWith('/register') ||
    route.startsWith('/forgot-password') ||
    route.startsWith('/reset-password') ||
    route.startsWith('/verify-email') ||
    route.startsWith('/payment') ||
    route.startsWith('/order')
  );
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function normalizeChunk(relFile) {
  return String(relFile ?? '')
    .replace(/^\/+/, '')
    .replace(/^_next\//, '');
}

function getGzipBytes(relFile) {
  const normalized = normalizeChunk(relFile);
  if (!normalized.endsWith('.js')) return 0;
  const fullPath = path.join(NEXT_DIR, normalized);
  if (!fs.existsSync(fullPath)) return 0;
  return zlib.gzipSync(fs.readFileSync(fullPath), { level: 9 }).length;
}

function toPublicRoute(relDir) {
  const cleaned = relDir
    .replace(/\\/g, '/')
    .split('/')
    .filter((seg) => seg && seg !== 'page' && !(seg.startsWith('(') && seg.endsWith(')')))
    .join('/');
  return cleaned ? `/${cleaned}` : '/';
}

function getInitialChunks(clientRefPath) {
  if (!fs.existsSync(clientRefPath)) return new Set();
  const code = fs.readFileSync(clientRefPath, 'utf8');
  const ctx = { globalThis: {} };
  vm.runInNewContext(code, ctx);
  const manifest = Object.values(ctx.globalThis.__RSC_MANIFEST ?? {})[0];
  if (!manifest) return new Set();

  const initial = new Set();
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
  return initial;
}

function main() {
  if (!fs.existsSync(NEXT_DIR)) {
    console.error('Missing .next build output. Run `npm run build` first.');
    process.exit(1);
  }

  const rootManifest = readJson(path.join(NEXT_DIR, 'build-manifest.json'));
  const sharedRootFiles = new Set(
    [...(rootManifest.rootMainFiles ?? []), ...(rootManifest.polyfillFiles ?? [])]
      .map(normalizeChunk)
      .filter((f) => f.endsWith('.js'))
  );

  const appPaths = readJson(path.join(NEXT_DIR, 'server', 'app-paths-manifest.json'));
  const failures = [];
  const rows = [];

  for (const key of Object.keys(appPaths)) {
    if (!key.endsWith('/page')) continue;
    const route = toPublicRoute(key.replace(/\/page$/, ''));
    if (route.startsWith('/_not-found') || route.startsWith('/_global-error') || route.startsWith('/_design')) {
      continue;
    }
    const clientRefPath = path.join(
      SERVER_APP_DIR,
      ...key.split('/').slice(0, -1),
      'page_client-reference-manifest.js'
    );
    const initialSet = new Set([...sharedRootFiles, ...getInitialChunks(clientRefPath)]);
    let gzipBytes = 0;
    for (const c of initialSet) gzipBytes += getGzipBytes(c);
    const gzipKb = +(gzipBytes / 1024).toFixed(1);
    const defaultBudgetKb = isTransactionalRoute(route) ? TRANSACTIONAL_BUDGET_KB : PUBLIC_BUDGET_KB;
    const override = budgetConfig.overrides?.[route];
    const budgetKb = typeof override?.maxKb === 'number' ? override.maxKb : defaultBudgetKb;
    const pass = gzipKb <= budgetKb;
    const source = override ? `override (${override.date})` : 'default';
    if (!pass) failures.push({ route, gzipKb, budgetKb });
    rows.push({ route, gzipKb, budgetKb, pass, source });
  }

  rows.sort((a, b) => a.route.localeCompare(b.route));
  console.log('\nDIANO Client — Initial JS Budget Check (Defaults: Public <= 200 KB | Transactional <= 250 KB)');
  console.log('| Route | Initial Gzip (KB) | Budget (KB) | Rule | Status |');
  console.log('|---|---:|---:|---|---|');
  for (const r of rows) {
    console.log(`| ${r.route} | ${r.gzipKb.toFixed(1)} | ${r.budgetKb} | ${r.source} | ${r.pass ? 'PASS' : 'OVER'} |`);
  }
  console.log('');

  if (failures.length > 0) {
    console.error(`${failures.length} route(s) exceed initial JS gzip budget.`);
    process.exit(1);
  }
  console.log('All routes are within initial JS gzip budget.');
}

main();
