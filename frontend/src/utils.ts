import { HISTORY_MAX_YEARS } from './constants';

/** YYYY-MM-DD in local time (toISOString would shift to UTC). */
export function toISODate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Parses YYYY-MM-DD as a local date (new Date('YYYY-MM-DD') would be UTC midnight). */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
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

const moneyFormatters = new Map<string, Intl.NumberFormat>();

export function formatMoney(value: number, currency = 'ARS'): string {
  let fmt = moneyFormatters.get(currency);
  if (!fmt) {
    fmt = new Intl.NumberFormat('es-AR', { style: 'currency', currency, maximumFractionDigits: 2 });
    moneyFormatters.set(currency, fmt);
  }
  return fmt.format(value);
}

const percentFormatter = new Intl.NumberFormat('es-AR', {
  style: 'percent',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});

/** 0.0123 -> "+1,2 %" */
export function formatPercent(ratio: number): string {
  return percentFormatter.format(ratio);
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
}

export function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
}

/** "16 nov" or "nov 2024" (withYear) for chart axes. */
export function formatShortDate(iso: string, withYear = false): string {
  const d = parseISODate(iso);
  return withYear
    ? d.toLocaleDateString('es-AR', { month: 'short', year: 'numeric' })
    : d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
}

export function formatLongDate(d: Date): string {
  return d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
}

/** Parses user input like "1.500,5" / "12,5" / "100". Returns null when not a positive number. */
export function parseAmount(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  // With a comma, dots are thousands separators (es-AR); otherwise a dot is the decimal separator.
  const normalized = trimmed.includes(',') ? trimmed.replace(/\./g, '').replace(',', '.') : trimmed;
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  return value > 0 && Number.isFinite(value) ? value : null;
}

export function prefersMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}
