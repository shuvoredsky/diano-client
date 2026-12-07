/**
 * Formats BDT monetary amounts from Decimal strings or numbers WITHOUT floating-point math.
 * Preserves exact 2-decimal precision from backend Prisma Decimal strings.
 */
export function formatBdtAmount(amount: string | number | null | undefined): string {
  if (amount === null || amount === undefined) {
    return '0.00';
  }

  const raw = String(amount).trim();
  if (!raw) {
    return '0.00';
  }

  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(raw);
  if (!match) {
    return '0.00';
  }

  const sign = match[1] ?? '';
  const intDigits = (match[2] ?? '0').replace(/^0+(?=\d)/, '');
  const decDigits = ((match[3] ?? '') + '00').slice(0, 2);

  // Indian/Bangladeshi comma grouping (e.g., 12,34,567) using string operations (safe for arbitrarily large numbers)
  let formattedInt = intDigits;
  if (intDigits.length > 3) {
    const lastThree = intDigits.slice(-3);
    const rest = intDigits.slice(0, -3);
    const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    formattedInt = `${groupedRest},${lastThree}`;
  }

  const isAllZero = intDigits === '0' && decDigits === '00';
  return `${isAllZero ? '' : sign}${formattedInt}.${decDigits}`;
}

export function formatBdtCurrency(
  amount: string | number | null | undefined,
  symbol = '৳'
): string {
  return `${symbol} ${formatBdtAmount(amount)}`;
}
