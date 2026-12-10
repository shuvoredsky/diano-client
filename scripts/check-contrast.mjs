import fs from 'node:fs';
import path from 'node:path';

export function hexToRgb(hex) {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = Number.parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function mixRgb(c1, pct1, c2) {
  const w1 = pct1 / 100;
  const w2 = 1 - w1;
  return [
    Math.round(c1[0] * w1 + c2[0] * w2),
    Math.round(c1[1] * w1 + c2[1] * w2),
    Math.round(c1[2] * w1 + c2[2] * w2),
  ];
}

function channelLum(c) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function contrastRatio(rgb1, rgb2) {
  const l1 = 0.2126 * channelLum(rgb1[0]) + 0.7152 * channelLum(rgb1[1]) + 0.0722 * channelLum(rgb1[2]);
  const l2 = 0.2126 * channelLum(rgb2[0]) + 0.7152 * channelLum(rgb2[1]) + 0.0722 * channelLum(rgb2[2]);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return +((lighter + 0.05) / (darker + 0.05)).toFixed(2);
}

export function readBrandHexFromTheme(themeCss) {
  const get = (name) => {
    const m = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{3,6})`).exec(themeCss);
    if (!m) throw new Error(`Missing ${name} in src/styles/theme.css`);
    return m[1];
  };
  return {
    brandPrimary: get('--brand-primary'),
    brandSecondary: get('--brand-secondary'),
    brandAccent: get('--brand-accent'),
  };
}

export function evaluateBrandContrast({ brandPrimary, brandSecondary, brandAccent }) {
  const p = hexToRgb(brandPrimary);
  const s = hexToRgb(brandSecondary);
  const a = hexToRgb(brandAccent);
  const white = [255, 255, 255];
  const black = [0, 0, 0];

  // Light derived tokens (mirroring src/styles/theme.css)
  const lightBg = mixRgb(s, 38, white);
  const lightFg = mixRgb(p, 28, hexToRgb('#0d1915'));
  const lightSecBg = mixRgb(s, 72, white);
  const lightPrimaryDeep = mixRgb(p, 92, black);

  // Dark derived tokens (mirroring src/styles/theme.css)
  const darkBg = mixRgb(p, 14, hexToRgb('#080f0c'));
  const darkFg = mixRgb(s, 45, hexToRgb('#f0f6f3'));
  const darkPrimaryFg = mixRgb(p, 30, hexToRgb('#050b08'));
  const darkSecBg = mixRgb(p, 30, hexToRgb('#0e1c17'));

  const checks = [
    { name: 'Light: foreground on background', fg: lightFg, bg: lightBg, min: 4.5 },
    { name: 'Light: primary-foreground on primary', fg: white, bg: p, min: 4.5 },
    { name: 'Light: primary text on background', fg: p, bg: lightBg, min: 4.5 },
    { name: 'Light: white on primary-deep (forest)', fg: white, bg: lightPrimaryDeep, min: 4.5 },
    { name: 'Light: secondary-foreground on secondary', fg: lightFg, bg: lightSecBg, min: 4.5 },
    { name: 'Light: ring vs background (UI 3:1)', fg: p, bg: lightBg, min: 3.0 },
    { name: 'Dark: foreground on background', fg: darkFg, bg: darkBg, min: 4.5 },
    { name: 'Dark: primary-foreground on primary', fg: darkPrimaryFg, bg: a, min: 4.5 },
    { name: 'Dark: primary text on background', fg: a, bg: darkBg, min: 4.5 },
    { name: 'Dark: white on primary-deep (forest)', fg: white, bg: p, min: 4.5 },
    { name: 'Dark: secondary-foreground on secondary', fg: darkFg, bg: darkSecBg, min: 4.5 },
    { name: 'Dark: ring vs background (UI 3:1)', fg: a, bg: darkBg, min: 3.0 },
  ];

  return checks.map((c) => {
    const ratio = contrastRatio(c.fg, c.bg);
    return { ...c, ratio, pass: ratio >= c.min };
  });
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('check-contrast.mjs')) {
  const themePath = path.resolve(process.cwd(), 'src/styles/theme.css');
  const css = fs.readFileSync(themePath, 'utf8');
  const brand = readBrandHexFromTheme(css);
  const results = evaluateBrandContrast(brand);

  console.log('\nDIANO Theme WCAG AA Contrast Audit');
  console.log(`Brand tokens: primary=${brand.brandPrimary}, secondary=${brand.brandSecondary}, accent=${brand.brandAccent}\n`);
  console.log('| Token Pair | Ratio | Required | Status |');
  console.log('|---|---:|---:|---|');
  let failed = 0;
  for (const r of results) {
    if (!r.pass) failed++;
    console.log(`| ${r.name} | ${r.ratio}:1 | >= ${r.min}:1 | ${r.pass ? 'PASS' : 'FAIL'} |`);
  }
  console.log('');
  if (failed > 0) {
    console.error(`Contrast audit FAILED (${failed} pair(s) below WCAG AA).`);
    process.exit(1);
  }
}

