import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch, requestedUrl } from '../test/fetchMock';
import { addMonths, historyFloor, toISODate } from '../utils';
import { HistoricalAverage } from './HistoricalAverage';

afterEach(() => vi.unstubAllGlobals());

const AVERAGE = {
  average: 1550,
  days: 3,
  type: 'oficial',
  min: 1500,
  max: 1600,
  series: [
    { date: '2026-11-14', value: 1500 },
    { date: '2026-11-15', value: 1550 },
    { date: '2026-11-16', value: 1600 },
  ],
};

const setDate = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const params = (fetch: ReturnType<typeof mockFetch>, call = 0) =>
  Object.fromEntries(requestedUrl(fetch, call).searchParams);

describe('HistoricalAverage', () => {
  it('loads the last month for the global dollar type on mount', async () => {
    const fetch = mockFetch(jsonResponse({ ...AVERAGE, type: 'bolsa' }));
    render(<HistoricalAverage dollarType="bolsa" />);

    const today = new Date();
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(params(fetch)).toEqual({
      dateStart: toISODate(addMonths(today, -1)),
      dateEnd: toISODate(today),
      type: 'bolsa',
    });
    expect(screen.getByRole('button', { name: '1M' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows the stats and the chart', async () => {
    mockFetch(jsonResponse(AVERAGE));
    render(<HistoricalAverage dollarType="oficial" />);

    expect(await screen.findByText(/1\.550,00/)).toBeInTheDocument();
    expect(screen.getByText(/Mínimo/).nextElementSibling?.textContent?.replace(/\s/g, ' ')).toBe('$ 1.500,00');
    expect(screen.getByText(/Variación/).nextElementSibling).toHaveTextContent('+6,7');
    expect(screen.getByText(/3 días con cotización/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Dólar Oficial/ })).toBeInTheDocument();
  });

  it('presets change the range and refetch', async () => {
    const fetch = mockFetch(jsonResponse(AVERAGE));
    render(<HistoricalAverage dollarType="oficial" />);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));

    await userEvent.click(screen.getByRole('button', { name: '4A' }));

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(params(fetch, 1).dateStart).toBe(toISODate(historyFloor()));
    expect(screen.getByLabelText('Desde')).toHaveValue(toISODate(historyFloor()));
    expect(screen.getByRole('button', { name: '4A' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('applies a custom range and clears the preset', async () => {
    const fetch = mockFetch(jsonResponse(AVERAGE));
    render(<HistoricalAverage dollarType="oficial" />);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));

    const start = toISODate(addMonths(new Date(), -2));
    setDate('Desde', start);
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar' }));

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(params(fetch, 1).dateStart).toBe(start);
    expect(screen.getByRole('button', { name: '1M' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('limits the date inputs to the last 4 years', () => {
    mockFetch(jsonResponse(AVERAGE));
    render(<HistoricalAverage dollarType="oficial" />);
    const today = new Date();

    for (const label of ['Desde', 'Hasta']) {
      const input = screen.getByLabelText(label);
      expect(input).toHaveAttribute('min', toISODate(historyFloor(today)));
      expect(input).toHaveAttribute('max', toISODate(today));
    }
  });

  it('validates the range without calling the API again', async () => {
    const fetch = mockFetch(jsonResponse(AVERAGE));
    render(<HistoricalAverage dollarType="oficial" />);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));

    setDate('Desde', '2026-02-01');
    setDate('Hasta', '2026-01-01');
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(screen.getByRole('alert')).toHaveTextContent('anterior o igual');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('shows the backend error message and retries on demand', async () => {
    const fetch = mockFetch(jsonResponse({ detail: 'No records found.' }, 404), jsonResponse(AVERAGE));
    render(<HistoricalAverage dollarType="oficial" />);

    expect(await screen.findByRole('alert')).toHaveTextContent('No records found.');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText(/1\.550,00/)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('refetches when the global dollar type changes', async () => {
    const fetch = mockFetch(jsonResponse(AVERAGE));
    const { rerender } = render(<HistoricalAverage dollarType="oficial" />);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));

    rerender(<HistoricalAverage dollarType="blue" />);

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(params(fetch, 1).type).toBe('blue');
  });
});
