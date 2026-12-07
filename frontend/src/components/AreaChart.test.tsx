import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { AreaChart } from './AreaChart';

const POINTS = [
  { date: '2026-11-14', value: 1500 },
  { date: '2026-11-15', value: 1550 },
  { date: '2026-11-16', value: 1600 },
];

describe('AreaChart', () => {
  it('describes the series for screen readers', () => {
    render(<AreaChart points={POINTS} label="Dólar Blue" />);
    const chart = screen.getByRole('img');
    expect(chart.getAttribute('aria-label')?.replace(/\s/g, ' ')).toMatch(/^Dólar Blue: de \$ 1\.500,00 .* a \$ 1\.600,00/);
  });

  it('can be explored with the keyboard', async () => {
    render(<AreaChart points={POINTS} label="Dólar Blue" />);
    screen.getByRole('img').focus();

    await userEvent.keyboard('{End}');
    expect(screen.getByRole('status')).toHaveTextContent('16/11/2026');

    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByRole('status')).toHaveTextContent(/1\.550,00.*15\/11\/2026/);

    await userEvent.keyboard('{Home}');
    expect(screen.getByRole('status')).toHaveTextContent('14/11/2026');

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('renders a single point without crashing', () => {
    render(<AreaChart points={[POINTS[0]]} label="Dólar Blue" />);
    expect(screen.getByRole('img')).toBeInTheDocument();
  });

  it('shows tooltip on pointerDown for touch devices', () => {
    render(<AreaChart points={POINTS} label="Dólar Blue" />);
    const plot = screen.getByRole('img');
    plot.getBoundingClientRect = () => ({ left: 0, width: 100 } as DOMRect);

    fireEvent.pointerDown(plot, { clientX: 50 });
    expect(screen.getByRole('status')).toHaveTextContent(/1\.550,00.*15\/11\/2026/);
  });
});
