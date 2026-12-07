import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { formatBdtAmount, formatBdtCurrency } from '@/lib/format/money';
import { formatDateDhaka } from '@/lib/format/date';
import { MoneyText } from '@/components/shared/money-text';
import { DateText } from '@/components/shared/date-text';

describe('Money formatting & MoneyText (BDT Decimal strings)', () => {
  it('handles zero, standard, negative, arbitrarily large strings, and invalid values without float math', () => {
    expect(formatBdtAmount('0.00')).toBe('0.00');
    expect(formatBdtAmount('1500')).toBe('1,500.00');
    expect(formatBdtAmount('1234567.89')).toBe('12,34,567.89');
    expect(formatBdtAmount('99999999999999999.95')).toBe('99,99,99,99,99,99,99,999.95');
    expect(formatBdtAmount('-250.5')).toBe('-250.50');
    expect(formatBdtAmount('invalid-amount')).toBe('0.00');
    expect(formatBdtAmount(null)).toBe('0.00');
    expect(formatBdtCurrency('1250.50')).toBe('৳ 1,250.50');
  });

  it('renders MoneyText with BDT symbol and tabular numbers', () => {
    render(<MoneyText amount="25000.00" />);
    expect(screen.getByText('৳')).toBeInTheDocument();
    expect(screen.getByText('25,000.00')).toBeInTheDocument();
  });
});

describe('Date formatting & DateText (Asia/Dhaka)', () => {
  it('converts UTC ISO timestamps into Asia/Dhaka (UTC+6) and handles invalid dates', () => {
    // 2026-12-06T20:00:00.000Z = 2026-12-07 02:00 AM in Asia/Dhaka
    expect(formatDateDhaka('2026-12-06T20:00:00.000Z', 'iso')).toBe('2026-12-07');
    expect(formatDateDhaka('2026-12-06T20:00:00.000Z', 'short')).toBe('07/12/2026');
    expect(formatDateDhaka('not-a-date')).toBe('—');
    expect(formatDateDhaka(null)).toBe('—');
  });

  it('renders DateText with optional BST timezone label', () => {
    render(<DateText date="2026-12-06T20:00:00.000Z" format="short" showTimezone />);
    expect(screen.getByText('07/12/2026')).toBeInTheDocument();
    expect(screen.getByText('BST')).toBeInTheDocument();
  });
});
