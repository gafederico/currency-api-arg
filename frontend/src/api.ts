import type { CurrencyCode, DollarType } from './constants';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

export interface DollarRate {
  moneda: string;
  casa: string;
  nombre: string;
  compra: number | null;
  venta: number | null;
  fechaActualizacion: string;
}

export interface SeriesPoint {
  date: string;
  value: number;
}

export interface AverageResponse {
  average: number;
  days: number;
  type: DollarType;
  min: number;
  max: number;
  series: SeriesPoint[];
}

export interface ConvertResponse {
  from: string;
  to: string;
  result: number;
  using_dollar_type: DollarType;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** FastAPI errors come as {detail: string} or {detail: [{msg, loc}, ...]} (validation). */
function extractDetail(body: unknown): string | null {
  if (!body || typeof body !== 'object' || !('detail' in body)) return null;
  const { detail } = body as { detail: unknown };
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    const msgs = detail
      .map((d) => (d && typeof d === 'object' && 'msg' in d ? String((d as { msg: unknown }).msg) : null))
      .filter(Boolean);
    return msgs.length ? msgs.join('. ') : null;
  }
  return null;
}

async function request<T>(
  path: string,
  params: Record<string, string | number>,
  signal?: AbortSignal,
): Promise<T> {
  const query = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
  const url = `${API_URL}${path}?${query}`;

  let response: Response;
  try {
    response = await fetch(url, { signal });
  } catch (err) {
    // Not `instanceof DOMException`: the class can differ between realms/environments.
    if (signal?.aborted || (err as { name?: unknown } | null)?.name === 'AbortError') throw err;
    throw new ApiError('No se pudo conectar con el servidor. ¿Está corriendo el backend?', 0);
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(extractDetail(body) ?? `Error del servidor (${response.status}).`, response.status);
  }
  return body as T;
}

export function getDollarRates(signal?: AbortSignal) {
  return request<DollarRate[]>('/current', { type: 'usd' }, signal);
}

export function getAverage(
  params: { dateStart: string; dateEnd: string; type: DollarType },
  signal?: AbortSignal,
) {
  return request<AverageResponse>('/average', params, signal);
}

export function convert(
  params: { amount: number; origin: CurrencyCode; target: CurrencyCode; dollarType: DollarType },
  signal?: AbortSignal,
) {
  const { amount, origin, target, dollarType } = params;
  return request<ConvertResponse>('/convert', { amount, origin, target, dollar_type: dollarType }, signal);
}
