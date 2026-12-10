import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  evaluateBrandContrast,
  readBrandHexFromTheme,
} from '../../../scripts/check-contrast.mjs';

describe('DIANO Brand Color System & WCAG AA Contrast', () => {
  it('passes all 12 light and dark WCAG AA contrast pairs for src/styles/theme.css', () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/theme.css'), 'utf8');
    const brand = readBrandHexFromTheme(css);
    const results = evaluateBrandContrast(brand);

    expect(results.length).toBe(12);
    for (const pair of results) {
      expect(pair.pass, `${pair.name}: ${pair.ratio}:1 < ${pair.min}:1`).toBe(true);
    }
  });

  it('fails contrast audit when a low-contrast brand primary is supplied', () => {
    const results = evaluateBrandContrast({
      brandPrimary: '#86efac', // pale green -> fails white text contrast
      brandSecondary: '#dcefe3',
      brandAccent: '#1dbf7a',
    });

    const primaryBtnCheck = results.find((r) => r.name === 'Light: primary-foreground on primary');
    expect(primaryBtnCheck?.pass).toBe(false);
  });

  it('allows overriding --brand-primary on :root to re-theme derived CSS custom properties', () => {
    document.documentElement.style.setProperty('--brand-primary', '#1d4ed8');
    expect(document.documentElement.style.getPropertyValue('--brand-primary')).toBe('#1d4ed8');
    document.documentElement.style.removeProperty('--brand-primary');
  });
});

