import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch, requestedUrl } from '../test/fetchMock';
import { historyFloor, toISODate } from '../utils';
import { HistoricalAverage } from './HistoricalAverage';

afterEach(() => vi.unstubAllGlobals());

const setDate = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('HistoricalAverage', () => {
  it('limits the date inputs to the last 4 years', () => {
    render(<HistoricalAverage dollarType="oficial" />);
    const today = new Date();

    for (const label of ['Desde', 'Hasta']) {
      const input = screen.getByLabelText(label);
      expect(input).toHaveAttribute('min', toISODate(historyFloor(today)));
      expect(input).toHaveAttribute('max', toISODate(today));
    }
  });

  it('queries with the global dollar type and shows the result', async () => {
    const fetch = mockFetch(jsonResponse({ average: 1578.3, days: 21, type: 'bolsa' }));
    render(<HistoricalAverage dollarType="bolsa" />);

    await userEvent.click(screen.getByRole('button', { name: 'Calcular' }));

    expect(requestedUrl(fetch).searchParams.get('type')).toBe('bolsa');
    expect(await screen.findByText(/21 días/)).toHaveTextContent('Promedio MEP');
    expect(screen.getByText(/1\.578,30/)).toBeInTheDocument();
  });

  it('validates the range without calling the API', async () => {
    const fetch = mockFetch(jsonResponse({}));
    render(<HistoricalAverage dollarType="oficial" />);

    setDate('Desde', '2026-02-01');
    setDate('Hasta', '2026-01-01');
    await userEvent.click(screen.getByRole('button', { name: 'Calcular' }));

    expect(screen.getByRole('alert')).toHaveTextContent('anterior o igual');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('shows the backend error message', async () => {
    mockFetch(jsonResponse({ detail: 'No records found.' }, 404));
    render(<HistoricalAverage dollarType="oficial" />);

    await userEvent.click(screen.getByRole('button', { name: 'Calcular' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('No records found.');
  });

  it('clears the result when the dollar type changes', async () => {
    mockFetch(jsonResponse({ average: 1500, days: 5, type: 'oficial' }));
    const { rerender } = render(<HistoricalAverage dollarType="oficial" />);

    await userEvent.click(screen.getByRole('button', { name: 'Calcular' }));
    expect(await screen.findByText(/5 días/)).toBeInTheDocument();

    rerender(<HistoricalAverage dollarType="blue" />);
    expect(screen.queryByText(/5 días/)).not.toBeInTheDocument();
  });
});
