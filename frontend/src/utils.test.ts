import { describe, expect, it } from 'vitest';
import { addMonths, formatMoney, historyFloor, toISODate } from './utils';

describe('dates', () => {
  it('formats local dates as YYYY-MM-DD', () => {
    expect(toISODate(new Date(2026, 0, 5))).toBe('2026-01-05');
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
});

describe('formatMoney', () => {
  // Intl uses non-breaking spaces; normalise them for readable assertions.
  const fmt = (...args: Parameters<typeof formatMoney>) => formatMoney(...args).replace(/\s/g, ' ');

  it('formats ARS with Argentine separators', () => {
    expect(fmt(1675.5)).toBe('$ 1.675,50');
  });

  it('formats other currencies with their code/symbol', () => {
    expect(fmt(100, 'USD')).toBe('US$ 100,00');
    expect(fmt(1234.5, 'EUR')).toBe('EUR 1.234,50'); // es-AR uses the ISO code for euros
  });
});
