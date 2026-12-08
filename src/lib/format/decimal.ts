const DECIMAL_PATTERN = /^(-)?(\d+)(?:\.(\d+))?$/;

interface ParsedDecimal {
  negative: boolean;
  intPart: string;
  fracPart: string;
}

function parseDecimalParts(raw: string | number | null | undefined): ParsedDecimal | null {
  if (raw === null || raw === undefined) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  const match = DECIMAL_PATTERN.exec(trimmed);
  if (!match) return null;
  return {
    negative: Boolean(match[1]),
    intPart: match[2] ?? '0',
    fracPart: match[3] ?? '',
  };
}

const ZERO = BigInt(0);
const TWO = BigInt(2);
const HUNDRED = BigInt(100);

function toScaledBigInt(parts: ParsedDecimal, scale: number): bigint {
  const digits = `${parts.intPart}${parts.fracPart.padEnd(scale, '0')}`;
  const magnitude = BigInt(digits);
  return parts.negative && magnitude !== ZERO ? -magnitude : magnitude;
}

/**
 * Validates and normalizes a numeric or Decimal string into a clean Decimal string
 * without using IEEE-754 float arithmetic.
 */
export function normalizeDecimalString(raw: string | number | null | undefined): string | null {
  const parts = parseDecimalParts(raw);
  if (!parts) return null;
  const cleanInt = parts.intPart.replace(/^0+(?=\d)/, '');
  const isZero = /^0+$/.test(cleanInt) && /^0*$/.test(parts.fracPart);
  const sign = parts.negative && !isZero ? '-' : '';
  return parts.fracPart.length > 0 ? `${sign}${cleanInt}.${parts.fracPart}` : `${sign}${cleanInt}`;
}

/**
 * Compares two Decimal strings using exact BigInt scaling.
 * Returns -1 if a < b, 0 if a === b, 1 if a > b. Returns null if either input is invalid.
 */
export function compareDecimal(
  a: string | number | null | undefined,
  b: string | number | null | undefined
): -1 | 0 | 1 | null {
  const pa = parseDecimalParts(a);
  const pb = parseDecimalParts(b);
  if (!pa || !pb) return null;
  const scale = Math.max(pa.fracPart.length, pb.fracPart.length);
  const sa = toScaledBigInt(pa, scale);
  const sb = toScaledBigInt(pb, scale);
  if (sa > sb) return 1;
  if (sa < sb) return -1;
  return 0;
}

/**
 * Strict comparison helper for valid Decimal strings (defaults invalid values to 0).
 */
export function compareDecimalStrings(a: string, b: string): number {
  return compareDecimal(a, b) ?? 0;
}

export function isZeroDecimal(raw: string | number | null | undefined): boolean {
  const parts = parseDecimalParts(raw);
  if (!parts) return false;
  return /^0+$/.test(parts.intPart) && /^0*$/.test(parts.fracPart);
}

export function minDecimal(values: Array<string | number | null | undefined>): string | null {
  let best: string | null = null;
  for (const val of values) {
    const normalized = normalizeDecimalString(val);
    if (normalized === null) continue;
    if (best === null || compareDecimal(normalized, best) === -1) {
      best = normalized;
    }
  }
  return best;
}

export function maxDecimal(values: Array<string | number | null | undefined>): string | null {
  let best: string | null = null;
  for (const val of values) {
    const normalized = normalizeDecimalString(val);
    if (normalized === null) continue;
    if (best === null || compareDecimal(normalized, best) === 1) {
      best = normalized;
    }
  }
  return best;
}

/**
 * Computes rounded integer discount percentage using pure BigInt arithmetic (zero float math).
 * Returns null if compareAt <= price, either is invalid, or compareAt <= 0.
 */
export function discountPercent(
  compareAt: string | number | null | undefined,
  price: string | number | null | undefined
): number | null {
  const orig = parseDecimalParts(compareAt);
  const curr = parseDecimalParts(price);
  if (!orig || !curr) return null;

  const scale = Math.max(orig.fracPart.length, curr.fracPart.length);
  const origScaled = toScaledBigInt(orig, scale);
  const currScaled = toScaledBigInt(curr, scale);

  if (origScaled <= ZERO || currScaled < ZERO || origScaled <= currScaled) {
    return null;
  }

  const diff = origScaled - currScaled;
  // Round half-up: (diff * 100 + orig / 2) / orig
  const pctBig = (diff * HUNDRED + origScaled / TWO) / origScaled;
  const pct = Number(pctBig);
  return pct > 0 ? pct : null;
}
