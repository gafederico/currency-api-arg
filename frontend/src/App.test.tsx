import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { DOLLAR_TYPE_STORAGE_KEY } from './hooks/useDollarType';
import { THEME_STORAGE_KEY } from './hooks/useTheme';
import { RATES, jsonResponse, mockFetch } from './test/fetchMock';

afterEach(() => {
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.theme;
});

describe('App', () => {
  it('switches tabs with clicks and arrow keys', async () => {
    mockFetch(jsonResponse(RATES));
    render(<App />);

    const tabs = screen.getAllByRole('tab');
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[1]).toHaveAttribute('tabindex', '-1');

    await userEvent.click(tabs[2]);
    expect(tabs[2]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Conversor');

    await userEvent.keyboard('{ArrowRight}');
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[0]).toHaveFocus();

    await userEvent.keyboard('{ArrowLeft}');
    expect(tabs[2]).toHaveFocus();
  });

  it('remembers the global dollar type', async () => {
    mockFetch(jsonResponse(RATES));
    const { unmount } = render(<App />);

    await userEvent.selectOptions(screen.getByLabelText('Tipo de dólar'), 'blue');
    expect(localStorage.getItem(DOLLAR_TYPE_STORAGE_KEY)).toBe('blue');
    unmount();

    render(<App />);
    expect(screen.getByLabelText('Tipo de dólar')).toHaveValue('blue');
  });

  it('clicking a rate card updates the global selector', async () => {
    mockFetch(jsonResponse(RATES));
    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: /^MEP/ }));
    expect(screen.getByLabelText('Tipo de dólar')).toHaveValue('bolsa');
    expect(screen.getByRole('article', { name: 'Dólar MEP' })).toBeInTheDocument();
  });

  it('ignores an invalid stored dollar type', () => {
    mockFetch(jsonResponse(RATES));
    localStorage.setItem(DOLLAR_TYPE_STORAGE_KEY, 'nope');
    render(<App />);

    expect(screen.getByLabelText('Tipo de dólar')).toHaveValue('oficial');
  });

  it('toggles and remembers the theme', async () => {
    mockFetch(jsonResponse(RATES));
    render(<App />);

    // jsdom has no matchMedia, so the system theme resolves to light.
    await userEvent.click(screen.getByRole('button', { name: 'Usar tema oscuro' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    await userEvent.click(screen.getByRole('button', { name: 'Usar tema claro' }));
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});
