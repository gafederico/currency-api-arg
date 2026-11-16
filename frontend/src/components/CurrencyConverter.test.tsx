import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch, requestedUrl } from '../test/fetchMock';
import { CurrencyConverter } from './CurrencyConverter';

afterEach(() => vi.unstubAllGlobals());

const convertButton = () => screen.getByRole('button', { name: 'Convertir' });

describe('CurrencyConverter', () => {
  it('offers every supported currency', () => {
    render(<CurrencyConverter dollarType="oficial" />);
    const options = screen.getAllByRole('option', { hidden: true }).map((o) => o.getAttribute('value'));
    for (const code of ['ARS', 'USD', 'EUR', 'BRL', 'CLP', 'UYU']) expect(options).toContain(code);
  });

  it('converts using the global dollar type and formats the result', async () => {
    const fetch = mockFetch(
      jsonResponse({ from: '100 USD', to: '157830 ARS', result: 157830, using_dollar_type: 'bolsa' }),
    );
    render(<CurrencyConverter dollarType="bolsa" />);

    await userEvent.click(convertButton());

    const params = requestedUrl(fetch).searchParams;
    expect(Object.fromEntries(params)).toMatchObject({
      amount: '100',
      origin: 'USD',
      target: 'ARS',
      dollar_type: 'bolsa',
    });
    expect(await screen.findByText(/157\.830,00/)).toBeInTheDocument();
    expect(screen.getByText('Usando dólar MEP')).toBeInTheDocument();
  });

  it('accepts a comma as decimal separator', async () => {
    const fetch = mockFetch(jsonResponse({ from: '', to: '', result: 1, using_dollar_type: 'oficial' }));
    render(<CurrencyConverter dollarType="oficial" />);

    const amount = screen.getByLabelText('Monto');
    await userEvent.clear(amount);
    await userEvent.type(amount, '12,5');
    await userEvent.click(convertButton());

    expect(requestedUrl(fetch).searchParams.get('amount')).toBe('12.5');
  });

  it.each(['0', '-5', 'abc', ''])('rejects the amount %j without calling the API', async (value) => {
    const fetch = mockFetch(jsonResponse({}));
    render(<CurrencyConverter dollarType="oficial" />);

    const amount = screen.getByLabelText('Monto');
    await userEvent.clear(amount);
    if (value) await userEvent.type(amount, value);
    await userEvent.click(convertButton());

    expect(screen.getByRole('alert')).toHaveTextContent('mayor a cero');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects converting a currency to itself', async () => {
    const fetch = mockFetch(jsonResponse({}));
    render(<CurrencyConverter dollarType="oficial" />);

    await userEvent.selectOptions(screen.getByLabelText('A'), 'USD');
    await userEvent.click(convertButton());

    expect(screen.getByRole('alert')).toHaveTextContent('distintas');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('swaps origin and target', async () => {
    render(<CurrencyConverter dollarType="oficial" />);

    await userEvent.click(screen.getByRole('button', { name: 'Invertir monedas' }));

    expect(screen.getByLabelText('De')).toHaveValue('ARS');
    expect(screen.getByLabelText('A')).toHaveValue('USD');
  });

  it('shows backend errors', async () => {
    mockFetch(jsonResponse({ detail: 'Upstream rates service timed out.' }, 504));
    render(<CurrencyConverter dollarType="oficial" />);

    await userEvent.click(convertButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('timed out');
  });
});
