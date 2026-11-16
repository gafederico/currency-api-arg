import { afterEach, describe, expect, it, vi } from 'vitest';
import { API_URL, ApiError, convert, getAverage, getDollarRates } from './api';
import { jsonResponse, mockFetch, requestedUrl } from './test/fetchMock';

afterEach(() => vi.unstubAllGlobals());

describe('api client', () => {
  it('builds URLs with encoded query params', async () => {
    const fetch = mockFetch(jsonResponse({ average: 1, days: 1, type: 'blue' }));
    await getAverage({ dateStart: '2026-01-01', dateEnd: '2026-01-31', type: 'blue' });

    const url = requestedUrl(fetch);
    expect(url.origin + url.pathname).toBe(`${API_URL}/average`);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      dateStart: '2026-01-01',
      dateEnd: '2026-01-31',
      type: 'blue',
    });
  });

  it('sends dollarType as dollar_type to /convert', async () => {
    const fetch = mockFetch(jsonResponse({ from: '', to: '', result: 1, using_dollar_type: 'bolsa' }));
    await convert({ amount: 10, origin: 'USD', target: 'ARS', dollarType: 'bolsa' });

    expect(requestedUrl(fetch).searchParams.get('dollar_type')).toBe('bolsa');
  });

  it('passes the abort signal to fetch', async () => {
    const fetch = mockFetch(jsonResponse([]));
    const controller = new AbortController();
    await getDollarRates(controller.signal);

    expect(fetch.mock.calls[0][1]?.signal).toBe(controller.signal);
  });

  it('uses the backend string detail as the error message', async () => {
    mockFetch(jsonResponse({ detail: 'History is limited to the last 4 years' }, 422));

    await expect(getDollarRates()).rejects.toMatchObject({
      name: 'ApiError',
      status: 422,
      message: 'History is limited to the last 4 years',
    });
  });

  it('joins FastAPI validation error messages', async () => {
    mockFetch(jsonResponse({ detail: [{ msg: 'Field required' }, { msg: 'Input should be > 0' }] }, 422));

    await expect(getDollarRates()).rejects.toThrow('Field required. Input should be > 0');
  });

  it('falls back to a generic message when the body is not JSON', async () => {
    mockFetch(new Response('Bad gateway', { status: 502 }));

    await expect(getDollarRates()).rejects.toThrow('Error del servidor (502).');
  });

  it('reports network failures as ApiError with status 0', async () => {
    mockFetch(new TypeError('Failed to fetch'));

    const err = await getDollarRates().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 0 });
  });

  it('rethrows aborts untouched', async () => {
    mockFetch(new DOMException('aborted', 'AbortError'));

    await expect(getDollarRates()).rejects.toMatchObject({ name: 'AbortError' });
  });
});
