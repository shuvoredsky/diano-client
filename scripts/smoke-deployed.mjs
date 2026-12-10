const base = (process.env.SMOKE_BASE_URL || '').trim().replace(/\/$/, '');

if (!base) {
  console.log('[smoke:deployed] skipped (no SMOKE_BASE_URL env set). Example: SMOKE_BASE_URL=https://shop.yourdomain.com npm run smoke:deployed');
  process.exit(0);
}

const failures = [];

async function check(name, fn) {
  try {
    await fn();
    console.log(`PASS: ${name}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`FAIL: ${name} -> ${msg}`);
    failures.push(`${name}: ${msg}`);
  }
}

await check('GET / returns 200 with security headers', async () => {
  const res = await fetch(`${base}/`);
  if (res.status !== 200) throw new Error(`status ${res.status}`);
  for (const h of ['content-security-policy', 'x-frame-options', 'x-content-type-options', 'referrer-policy']) {
    if (!res.headers.get(h)) throw new Error(`missing header ${h}`);
  }
  if (res.headers.get('x-powered-by')) throw new Error('x-powered-by should be hidden');
});

await check('GET /api/health returns 200', async () => {
  const res = await fetch(`${base}/api/health`);
  if (res.status !== 200) throw new Error(`status ${res.status}`);
});

await check('GET /robots.txt disallows private routes', async () => {
  const res = await fetch(`${base}/robots.txt`);
  if (res.status !== 200) throw new Error(`status ${res.status}`);
  const text = await res.text();
  if (!text.includes('Disallow: /checkout') || !text.includes('Disallow: /account')) {
    throw new Error('missing Disallow rules');
  }
});

await check('GET /sitemap.xml returns valid XML urlset', async () => {
  const res = await fetch(`${base}/sitemap.xml`);
  if (res.status !== 200) throw new Error(`status ${res.status}`);
  const text = await res.text();
  if (!text.includes('<urlset')) throw new Error('invalid sitemap XML');
});

for (const priv of ['/cart', '/checkout', '/login', '/account']) {
  await check(`GET ${priv} returns Cache-Control: private, no-store and X-Robots-Tag: noindex`, async () => {
    const res = await fetch(`${base}${priv}`);
    if (res.status !== 200) throw new Error(`status ${res.status}`);
    const cc = res.headers.get('cache-control') || '';
    const robots = res.headers.get('x-robots-tag') || '';
    if (!cc.includes('no-store')) throw new Error(`missing no-store (${cc})`);
    if (!robots.toLowerCase().includes('noindex')) throw new Error(`missing X-Robots-Tag noindex (${robots})`);
  });
}

if (failures.length > 0) {
  console.error(`\n[smoke:deployed] ${failures.length} check(s) failed.`);
  process.exit(1);
}
console.log('\n[smoke:deployed] All read-only post-deploy checks passed.');
