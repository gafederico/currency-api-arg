import { HISTORY_MAX_YEARS } from './constants';

/** YYYY-MM-DD in local time (toISOString would shift to UTC). */
export function toISODate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addMonths(d: Date, months: number): Date {
  const result = new Date(d);
  const day = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  // Clamp (e.g. Mar 31 - 1 month -> Feb 28/29)
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, lastDay));
  return result;
}

/** Oldest date the backend accepts for /average. */
export function historyFloor(today = new Date()): Date {
  return addMonths(today, -12 * HISTORY_MAX_YEARS);
}

const formatters = new Map<string, Intl.NumberFormat>();

export function formatMoney(value: number, currency = 'ARS'): string {
  let fmt = formatters.get(currency);
  if (!fmt) {
    fmt = new Intl.NumberFormat('es-AR', { style: 'currency', currency, maximumFractionDigits: 2 });
    formatters.set(currency, fmt);
  }
  return fmt.format(value);
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
}
