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
  const localCli = path.join(ROOT, 'node_modules', 'lighthouse', 'cli', 'index.js');
  if (fs.existsSync(localCli)) {
    return { cmd: process.execPath, args: [localCli] };
  }
  const globalCheck = spawnSync(process.platform === 'win32' ? 'lighthouse.cmd' : 'lighthouse', ['--version'], {
    stdio: 'pipe',
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  if (globalCheck.status === 0) {
    return { cmd: process.platform === 'win32' ? 'lighthouse.cmd' : 'lighthouse', args: [] };
  }
  return null;
}

async function resolveChromePath() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  try {
    const pw = await import('@playwright/test');
    const exe = pw.chromium.executablePath();
    if (exe && fs.existsSync(exe)) return exe;
  } catch {
    // fall back to system Chrome
  }
  return undefined;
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
    shell: process.platform === 'win32',
    env: {
      ...process.env,
      API_BASE_URL: 'http://127.0.0.1:4010',
      NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:3020',
      NEXT_PUBLIC_API_BASE_PATH: '/api/proxy',
      NEXT_PUBLIC_SOCKET_URL: 'http://127.0.0.1:4010',
      E2E_LOCAL_MOCK_IMAGES: '1',
    },
    stdio: 'ignore',
  });

  const chromePath = await resolveChromePath();

  try {
    const mockReady = await waitForUrl('http://127.0.0.1:4010/api/v1/public/site-config');
    const appReady = await waitForUrl('http://127.0.0.1:3020/');
    if (!mockReady || !appReady) {
      throw new Error('Timed out waiting for mock API or Next.js production server.');
    }

    const formArg = process.argv.find((a) => a.startsWith('--form='))?.split('=')[1];
    const presets = formArg === 'mobile' || formArg === 'desktop' ? [formArg] : ['mobile', 'desktop'];

    console.log('| Route | Form | Perf | A11y | BP | SEO | LCP | CLS | TBT |');
    console.log('| --- | --- | ---: | ---: | ---: | ---: | --- | --- | --- |');
    for (const preset of presets) {
      for (const route of ROUTES) {
        const outFile = path.join(REPORT_DIR, `${route.name}-${preset}.json`);
        const presetFlags =
          preset === 'desktop'
            ? ['--preset=desktop']
            : ['--form-factor=mobile', '--screenEmulation.mobile=true'];

        spawnSync(
          lh.cmd,
          [
            ...lh.args,
            `http://127.0.0.1:3020${route.path}`,
            ...presetFlags,
            '--output=json',
            `--output-path=${outFile}`,
            '--quiet',
            '--chrome-flags=--headless --no-sandbox --disable-gpu',
          ],
          {
            encoding: 'utf8',
            timeout: 60000,
            env: chromePath ? { ...process.env, CHROME_PATH: chromePath } : process.env,
          }
        );

        if (!fs.existsSync(outFile)) {
          console.log(`| ${route.path} | ${preset} | ERR | ERR | ERR | ERR | - | - | - |`);
          continue;
        }

        const data = JSON.parse(fs.readFileSync(outFile, 'utf8'));
        const score = (id) =>
          typeof data.categories?.[id]?.score === 'number'
            ? Math.round(data.categories[id].score * 100)
            : 'N/A';
        const lcp = data.audits?.['largest-contentful-paint']?.displayValue ?? '-';
        const cls = data.audits?.['cumulative-layout-shift']?.displayValue ?? '-';
        const tbt = data.audits?.['total-blocking-time']?.displayValue ?? '-';
        const note = data.runtimeError?.code ? ` (${data.runtimeError.code})` : '';
        console.log(
          `| ${route.path} | ${preset} | ${score('performance')}${note} | ${score('accessibility')} | ${score('best-practices')} | ${score('seo')} | ${lcp} | ${cls} | ${tbt} |`
        );
      }
    }
  } finally {
    appProc.kill();
    mockProc.kill();
  }
}

main().catch((err) => {
  console.error('[perf:lighthouse] Failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
