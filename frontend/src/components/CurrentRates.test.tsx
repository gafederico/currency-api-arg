import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RATES, jsonResponse, mockFetch } from '../test/fetchMock';
import { CurrentRates } from './CurrentRates';

afterEach(() => vi.unstubAllGlobals());

const text = (el: HTMLElement) => el.textContent?.replace(/\s/g, ' ') ?? '';

describe('CurrentRates', () => {
  it('shows a skeleton while loading, then the selected dollar as hero', async () => {
    mockFetch(jsonResponse(RATES));
    render(<CurrentRates selected="bolsa" onSelect={() => {}} />);

    expect(screen.getByRole('status')).toHaveTextContent('Cargando');
    const hero = await screen.findByRole('article', { name: 'Dólar MEP' });
    expect(text(hero)).toContain('$ 1.578,30');
    expect(text(hero)).toContain('+0,5%'); // gap: 1578.3 / 1570 - 1
  });

  it('lists every dollar type with its gap against the official rate', async () => {
    mockFetch(jsonResponse(RATES));
    render(<CurrentRates selected="oficial" onSelect={() => {}} />);

    const list = await screen.findByRole('list', { name: 'Todos los tipos de dólar' });
    const buttons = within(list).getAllByRole('button');
    expect(buttons).toHaveLength(3);
    expect(text(buttons[0])).toContain('Referencia');
    expect(text(buttons[1])).toMatch(/Blue.*\+0,6/);
    expect(buttons[0]).toHaveAttribute('aria-pressed', 'true');
    expect(buttons[1]).toHaveAttribute('aria-pressed', 'false');
  });

  it('selects a dollar type when its card is clicked', async () => {
    mockFetch(jsonResponse(RATES));
    const onSelect = vi.fn();
    render(<CurrentRates selected="oficial" onSelect={onSelect} />);

    await userEvent.click(await screen.findByRole('button', { name: /^Blue/ }));
    expect(onSelect).toHaveBeenCalledWith('blue');
  });

  it('shows the error and retries on demand', async () => {
    const fetch = mockFetch(new TypeError('Failed to fetch'), jsonResponse(RATES));
    render(<CurrentRates selected="oficial" onSelect={() => {}} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar con el servidor');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('article', { name: 'Dólar Oficial' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('refreshes with the refresh button', async () => {
    const fetch = mockFetch(jsonResponse(RATES));
    render(<CurrentRates selected="oficial" onSelect={() => {}} />);
    await screen.findByRole('article');

    await userEvent.click(screen.getByRole('button', { name: 'Actualizar cotizaciones' }));
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('handles null compra and zero oficial venta safely', async () => {
    mockFetch(
      jsonResponse([
        { moneda: 'USD', casa: 'oficial', nombre: 'Oficial', compra: 0, venta: 0, fechaActualizacion: 'invalid' },
        { moneda: 'USD', casa: 'tarjeta', nombre: 'Tarjeta', compra: null, venta: 1600, fechaActualizacion: '2026-11-16T11:00:00.000Z' },
      ]),
    );
    render(<CurrentRates selected="tarjeta" onSelect={() => {}} />);

    const hero = await screen.findByRole('article', { name: 'Dólar Tarjeta' });
    expect(text(hero)).toContain('$ 1.600,00');
    expect(text(hero)).toContain('Compra—');
    expect(text(hero)).toContain('Spread—');
    expect(text(hero)).not.toContain('NaN');
  });
});
