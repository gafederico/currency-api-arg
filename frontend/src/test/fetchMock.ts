import { vi } from 'vitest';

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Stubs global fetch; each call gets the next response (or the last one, repeated). */
export function mockFetch(...responses: Array<Response | Error>) {
  const fn = vi.fn(async (_url: string, init?: RequestInit) => {
    void init;
    const next = responses.length > 1 ? responses.shift()! : responses[0];
    // Not `instanceof Error`: jsdom's DOMException doesn't extend it.
    if (!(next instanceof Response)) throw next;
    return next.clone();
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

export function requestedUrl(fn: ReturnType<typeof mockFetch>, call = 0): URL {
  return new URL(fn.mock.calls[call][0]);
}

export const RATES = [
  { moneda: 'USD', casa: 'oficial', nombre: 'Oficial', compra: 1520, venta: 1570, fechaActualizacion: '2026-11-16T11:00:00.000Z' },
  { moneda: 'USD', casa: 'blue', nombre: 'Blue', compra: 1560, venta: 1580, fechaActualizacion: '2026-11-16T11:00:00.000Z' },
  { moneda: 'USD', casa: 'bolsa', nombre: 'Bolsa', compra: 1578.3, venta: 1578.3, fechaActualizacion: '2026-11-16T11:00:00.000Z' },
];
