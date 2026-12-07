import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch, requestedUrl } from '../test/fetchMock';
import { CONVERT_DEBOUNCE_MS, CurrencyConverter } from './CurrencyConverter';

afterEach(() => vi.unstubAllGlobals());

const RESULT = { from: '100 USD', to: '157830 ARS', result: 157830, using_dollar_type: 'bolsa' };
const settle = () => new Promise((r) => setTimeout(r, CONVERT_DEBOUNCE_MS + 100));

describe('CurrencyConverter', () => {
  it('offers every supported currency', () => {
    mockFetch(jsonResponse(RESULT));
    render(<CurrencyConverter dollarType="oficial" />);
    const options = screen.getAllByRole('option', { hidden: true }).map((o) => o.getAttribute('value'));
    for (const code of ['ARS', 'USD', 'EUR', 'BRL', 'CLP', 'UYU']) expect(options).toContain(code);
  });

  it('converts automatically with the global dollar type', async () => {
    const fetch = mockFetch(jsonResponse(RESULT));
    render(<CurrencyConverter dollarType="bolsa" />);

    expect(await screen.findByText(/157\.830,00/)).toBeInTheDocument();
    expect(Object.fromEntries(requestedUrl(fetch).searchParams)).toMatchObject({
      amount: '100',
      origin: 'USD',
      target: 'ARS',
      dollar_type: 'bolsa',
    });
    // unit rate + dollar type used
    expect(screen.getByText(/1 USD = \$\s1\.578,30 · Dólar MEP/)).toBeInTheDocument();
  });

  it('debounces typing into a single request', async () => {
    const fetch = mockFetch(jsonResponse(RESULT));
    render(<CurrencyConverter dollarType="oficial" />);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));

    const amount = screen.getByLabelText('Monto');
    await userEvent.clear(amount);
    await userEvent.type(amount, '1.500,5');
    await settle();

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(requestedUrl(fetch, 1).searchParams.get('amount')).toBe('1500.5');
  });

  it.each(['0', '-5', 'abc', '1,2,3'])('rejects the amount %j without calling the API', async (value) => {
    const fetch = mockFetch(jsonResponse(RESULT));
    render(<CurrencyConverter dollarType="oficial" />);

    const amount = screen.getByLabelText('Monto');
    await userEvent.clear(amount);
    await userEvent.type(amount, value);
    await settle();

    expect(screen.getByRole('alert')).toHaveTextContent('mayor a cero');
    expect(amount).toHaveAttribute('aria-invalid', 'true');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('asks for an amount when the field is empty', async () => {
    const fetch = mockFetch(jsonResponse(RESULT));
    render(<CurrencyConverter dollarType="oficial" />);

    await userEvent.clear(screen.getByLabelText('Monto'));
    await settle();

    expect(screen.getByText('Ingresá un monto para convertir.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects converting a currency to itself', async () => {
    const fetch = mockFetch(jsonResponse(RESULT));
    render(<CurrencyConverter dollarType="oficial" />);

    await userEvent.selectOptions(screen.getByLabelText('A'), 'USD');
    await settle();

    expect(screen.getByRole('alert')).toHaveTextContent('distintas');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('swaps origin and target', async () => {
    mockFetch(jsonResponse(RESULT));
    render(<CurrencyConverter dollarType="oficial" />);

    await userEvent.click(screen.getByRole('button', { name: 'Invertir monedas' }));

    expect(screen.getByLabelText('De')).toHaveValue('ARS');
    expect(screen.getByLabelText('A')).toHaveValue('USD');
  });

  it('shows backend errors and retries on demand', async () => {
    const fetch = mockFetch(
      jsonResponse({ detail: 'Upstream rates service timed out.' }, 504),
      jsonResponse(RESULT),
    );
    render(<CurrencyConverter dollarType="oficial" />);

    expect(await screen.findByRole('alert')).toHaveTextContent('timed out');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText(/157\.830,00/)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('converts immediately without debounce when swapping currencies', async () => {
    const fetch = mockFetch(jsonResponse(RESULT));
    render(<CurrencyConverter dollarType="oficial" />);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));

    await userEvent.click(screen.getByRole('button', { name: 'Invertir monedas' }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(Object.fromEntries(requestedUrl(fetch, 1).searchParams)).toMatchObject({
      origin: 'ARS',
      target: 'USD',
    });
  });
});
