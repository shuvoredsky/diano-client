import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const REPORT_DIR = path.join(ROOT, 'lighthouse-reports');
const ROUTES = [
  { name: 'home', path: '/' },
  { name: 'category', path: '/categories/men' },
  { name: 'pdp', path: '/products/emerald-cotton-panjabi' },
  { name: 'cart', path: '/cart' },
  { name: 'checkout', path: '/checkout' },
  { name: 'track-order', path: '/track-order' },
];

function findLighthouseBin() {
  const check = spawnSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['--no-install', 'lighthouse', '--version'],
    { stdio: 'pipe', encoding: 'utf8' }
  );
  if (check.status === 0) {
    return { cmd: process.platform === 'win32' ? 'npx.cmd' : 'npx', args: ['--no-install', 'lighthouse'] };
  }
  const globalCheck = spawnSync(process.platform === 'win32' ? 'lighthouse.cmd' : 'lighthouse', ['--version'], {
    stdio: 'pipe',
    encoding: 'utf8',
  });
  if (globalCheck.status === 0) {
    return { cmd: process.platform === 'win32' ? 'lighthouse.cmd' : 'lighthouse', args: [] };
  }
  return null;
}

async function waitForUrl(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 404) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

async function main() {
  const lh = findLighthouseBin();
  if (!lh) {
    console.log(
      '[perf:lighthouse] Lighthouse CLI is not installed locally.\n' +
        'Install globally (`npm i -g lighthouse`) or as a devDependency (`npm i -D lighthouse`), then re-run `npm run perf:lighthouse`.'
    );
    process.exit(0);
  }

  if (!fs.existsSync(path.join(ROOT, '.next', 'BUILD_ID'))) {
    console.error('[perf:lighthouse] No production build found. Run `npm run build` first.');
    process.exit(1);
  }

  fs.mkdirSync(REPORT_DIR, { recursive: true });

  const mockProc = spawn(process.execPath, ['tests/e2e/mock-api/server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, MOCK_API_PORT: '4010' },
    stdio: 'ignore',
  });

  const nextBin = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const appProc = spawn(nextBin, ['next', 'start', '-p', '3020'], {
    cwd: ROOT,
    env: {
      ...process.env,
      API_BASE_URL: 'http://127.0.0.1:4010/api/v1',
      NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:3020',
    },
    stdio: 'ignore',
  });

  try {
    const mockReady = await waitForUrl('http://127.0.0.1:4010/api/v1/public/site-config');
    const appReady = await waitForUrl('http://127.0.0.1:3020/');
    if (!mockReady || !appReady) {
      throw new Error('Timed out waiting for mock API or Next.js production server.');
    }

    const rows = [];
    for (const preset of ['mobile', 'desktop']) {
      for (const route of ROUTES) {
        const outFile = path.join(REPORT_DIR, `${route.name}-${preset}.json`);
        const presetFlags =
          preset === 'desktop'
            ? ['--preset=desktop']
            : ['--emulated-form-factor=mobile'];

        const res = spawnSync(
          lh.cmd,
          [
            ...lh.args,
            `http://127.0.0.1:3020${route.path}`,
            ...presetFlags,
            '--output=json',
            `--output-path=${outFile}`,
            '--quiet',
            '--chrome-flags=--headless=new --no-sandbox',
          ],
          { encoding: 'utf8', timeout: 90000 }
        );

        if (res.status !== 0 || !fs.existsSync(outFile)) {
          rows.push(`| ${route.path} | ${preset} | ERR | ERR | ERR | ERR | - | - | - |`);
          continue;
        }

        const data = JSON.parse(fs.readFileSync(outFile, 'utf8'));
        const score = (id) => Math.round((data.categories?.[id]?.score ?? 0) * 100);
        const lcp = data.audits?.['largest-contentful-paint']?.displayValue ?? '-';
        const cls = data.audits?.['cumulative-layout-shift']?.displayValue ?? '-';
        const tbt = data.audits?.['total-blocking-time']?.displayValue ?? '-';
        rows.push(
          `| ${route.path} | ${preset} | ${score('performance')} | ${score('accessibility')} | ${score('best-practices')} | ${score('seo')} | ${lcp} | ${cls} | ${tbt} |`
        );
      }
    }

    console.log('| Route | Form | Perf | A11y | BP | SEO | LCP | CLS | TBT |');
    console.log('| --- | --- | ---: | ---: | ---: | ---: | --- | --- | --- |');
    for (const row of rows) console.log(row);
  } finally {
    appProc.kill();
    mockProc.kill();
  }
}

main().catch((err) => {
  console.error('[perf:lighthouse] Failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
