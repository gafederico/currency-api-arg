import { describe, expect, it } from 'vitest';
import {
  addMonths,
  formatMoney,
  formatPercent,
  formatTime,
  historyFloor,
  parseAmount,
  parseISODate,
  toISODate,
} from './utils';

// Intl uses non-breaking spaces; normalise them for readable assertions.
const norm = (s: string) => s.replace(/\s/g, ' ');

describe('dates', () => {
  it('formats local dates as YYYY-MM-DD', () => {
    expect(toISODate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('parses YYYY-MM-DD as a local date', () => {
    const d = parseISODate('2026-03-09');
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 2, 9]);
  });

  it('clamps to the end of shorter months', () => {
    expect(toISODate(addMonths(new Date(2026, 2, 31), -1))).toBe('2026-02-28');
    expect(toISODate(addMonths(new Date(2024, 2, 31), -1))).toBe('2024-02-29');
  });

  it('history floor is 4 years back, like the backend', () => {
    expect(toISODate(historyFloor(new Date(2026, 10, 16)))).toBe('2022-11-16');
    expect(toISODate(historyFloor(new Date(2028, 1, 29)))).toBe('2024-02-29');
    expect(toISODate(historyFloor(new Date(2029, 1, 28)))).toBe('2025-02-28');
  });

  it('formats times in 24h', () => {
    expect(formatTime(new Date(2026, 10, 16, 13, 5).toISOString())).toBe('13:05');
    expect(formatTime('garbage')).toBe('');
  });
});

describe('numbers', () => {
  it('formats ARS with Argentine separators', () => {
    expect(norm(formatMoney(1675.5))).toBe('$ 1.675,50');
  });

  it('formats other currencies with their code/symbol', () => {
    expect(norm(formatMoney(100, 'USD'))).toBe('US$ 100,00');
    expect(norm(formatMoney(1234.5, 'EUR'))).toBe('EUR 1.234,50'); // es-AR uses the ISO code for euros
  });

  it('formats signed percentages', () => {
    expect(norm(formatPercent(0.0123))).toBe('+1,2%');
    expect(norm(formatPercent(-0.017))).toBe('-1,7%');
    expect(norm(formatPercent(0))).toBe('0,0%');
  });

  it.each([
    ['100', 100],
    ['12,5', 12.5],
    ['12.5', 12.5],
    ['1.500,75', 1500.75],
    [' 42 ', 42],
  ])('parses amount %j', (input, expected) => {
    expect(parseAmount(input)).toBe(expected);
  });

  it.each(['', '0', '-5', 'abc', '1,2,3', '1e5', '0,0'])('rejects amount %j', (input) => {
    expect(parseAmount(input)).toBeNull();
  });
});
