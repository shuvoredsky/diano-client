import { SITE_CONFIG } from '@/config/site';

export const DHAKA_TIMEZONE = SITE_CONFIG.timezone;

export type DhakaDateFormat = 'date' | 'datetime' | 'time' | 'short' | 'iso';

const DATE_FMT = new Intl.DateTimeFormat('en-GB', {
  timeZone: DHAKA_TIMEZONE,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const DATETIME_FMT = new Intl.DateTimeFormat('en-GB', {
  timeZone: DHAKA_TIMEZONE,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

const TIME_FMT = new Intl.DateTimeFormat('en-GB', {
  timeZone: DHAKA_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

const SHORT_FMT = new Intl.DateTimeFormat('en-GB', {
  timeZone: DHAKA_TIMEZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const ISO_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: DHAKA_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function formatDateDhaka(
  dateInput: string | Date | number | null | undefined,
  format: DhakaDateFormat = 'datetime',
  fallback = '—'
): string {
  if (dateInput === null || dateInput === undefined || dateInput === '') {
    return fallback;
  }

  const date =
    dateInput instanceof Date ? dateInput : new Date(dateInput);

  if (Number.isNaN(date.getTime())) {
    return fallback;
  }

  switch (format) {
    case 'date':
      return DATE_FMT.format(date);
    case 'time':
      return TIME_FMT.format(date).toUpperCase();
    case 'short':
      return SHORT_FMT.format(date);
    case 'iso':
      return ISO_FMT.format(date);
    case 'datetime':
    default:
      return DATETIME_FMT.format(date).replace(/\b(am|pm)\b/gi, (m) => m.toUpperCase());
  }
}
