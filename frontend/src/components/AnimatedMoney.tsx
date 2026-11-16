import { useAnimatedNumber } from '../hooks/useAnimatedNumber';
import { formatMoney } from '../utils';

interface Props {
  value: number;
  currency?: string;
  className?: string;
}

export function AnimatedMoney({ value, currency = 'ARS', className }: Props) {
  const display = useAnimatedNumber(value);
  return <span className={`num ${className ?? ''}`.trim()}>{formatMoney(display, currency)}</span>;
}
