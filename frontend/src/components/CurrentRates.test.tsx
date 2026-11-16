import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RATES, jsonResponse, mockFetch } from '../test/fetchMock';
import { CurrentRates } from './CurrentRates';

afterEach(() => vi.unstubAllGlobals());

describe('CurrentRates', () => {
  it('renders a card per dollar type with formatted prices', async () => {
    mockFetch(jsonResponse(RATES));
    render(<CurrentRates selected="oficial" />);

    expect(screen.getByRole('status')).toHaveTextContent('Cargando');
    const cards = await screen.findAllByRole('listitem');
    expect(cards).toHaveLength(3);

    const mep = cards[2];
    expect(within(mep).getByRole('heading')).toHaveTextContent('MEP');
    expect(mep.textContent?.replace(/\s/g, ' ')).toContain('$ 1.578,30');
  });

  it('highlights the globally selected dollar type', async () => {
    mockFetch(jsonResponse(RATES));
    render(<CurrentRates selected="blue" />);

    const cards = await screen.findAllByRole('listitem');
    expect(cards[1]).toHaveAttribute('aria-current', 'true');
    expect(cards[0]).not.toHaveAttribute('aria-current');
  });

  it('shows the error and retries on demand', async () => {
    const fetch = mockFetch(new TypeError('Failed to fetch'), jsonResponse(RATES));
    render(<CurrentRates selected="oficial" />);

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar con el servidor');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findAllByRole('listitem')).toHaveLength(3);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
