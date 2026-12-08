import { describe, expect, it } from 'vitest';
import {
  compareDecimal,
  discountPercent,
  isZeroDecimal,
  maxDecimal,
  minDecimal,
  normalizeDecimalString,
} from '@/lib/format/decimal';

describe('Decimal Money Helpers (Zero Float Math)', () => {
  it('compares equal, 0.00, large values, 3+ decimals, and invalid inputs accurately', () => {
    expect(compareDecimal('100', '100.00')).toBe(0);
    expect(compareDecimal('0', '0.000')).toBe(0);
    expect(compareDecimal('9999999999999999.99', '9999999999999999.98')).toBe(1);
    expect(compareDecimal('12.3456', '12.3457')).toBe(-1);
    expect(compareDecimal('abc', '100')).toBeNull();
    expect(compareDecimal(null, '100')).toBeNull();
  });

  it('checks zero and computes min/max over Decimal string arrays', () => {
    expect(isZeroDecimal('0')).toBe(true);
    expect(isZeroDecimal('0.00')).toBe(true);
    expect(isZeroDecimal('0.001')).toBe(false);
    expect(isZeroDecimal('invalid')).toBe(false);

    expect(minDecimal(['1850.50', '950.00', '1850.05', 'invalid', null])).toBe('950.00');
    expect(maxDecimal(['1850.50', '950.00', '9999999999999.99'])).toBe('9999999999999.99');
    expect(minDecimal([])).toBeNull();
    expect(normalizeDecimalString('00125.50')).toBe('125.50');
  });

  it('computes rounded integer discountPercent via BigInt only', () => {
    expect(discountPercent('2000.00', '1500.00')).toBe(25);
    expect(discountPercent('2000', '2000')).toBeNull();
    expect(discountPercent('1500', '2000')).toBeNull();
    expect(discountPercent('0.00', '0.00')).toBeNull();
    expect(discountPercent('100.000', '66.667')).toBe(33);
    expect(discountPercent('invalid', '100')).toBeNull();
  });
});
