import { useCallback, useEffect, useRef, useState } from 'react';
import { convert, type ConvertResponse } from '../api';
import { CURRENCIES, dollarLabel, type CurrencyCode, type DollarType } from '../constants';
import { useRequest } from '../hooks/useRequest';
import { formatMoney, parseAmount } from '../utils';
import { AnimatedMoney } from './AnimatedMoney';
import { ErrorMessage } from './ErrorMessage';
import { SwapIcon } from './icons';

interface Props {
  dollarType: DollarType;
}

interface Converted extends ConvertResponse {
  amount: number;
  origin: CurrencyCode;
  target: CurrencyCode;
}

export const CONVERT_DEBOUNCE_MS = 350;

function CurrencySelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: CurrencyCode;
  onChange: (v: CurrencyCode) => void;
}) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as CurrencyCode)}>
        {CURRENCIES.map((c) => (
          <option key={c.value} value={c.value}>
            {c.value} — {c.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function CurrencyConverter({ dollarType }: Props) {
  const [amount, setAmount] = useState('100');
  const [origin, setOrigin] = useState<CurrencyCode>('USD');
  const [target, setTarget] = useState<CurrencyCode>('ARS');
  const [swapTurns, setSwapTurns] = useState(0);
  const { status, data, error, run, reset } = useRequest<Converted>();
  const mountedRef = useRef(false);
  const prevAmountRef = useRef(amount);

  const value = parseAmount(amount);
  const validation =
    amount.trim() && value === null
      ? 'Ingresá un monto mayor a cero.'
      : origin === target
        ? 'Elegí dos monedas distintas.'
        : null;

  const execute = useCallback(() => {
    if (value === null || validation) return;
    run(async (signal) => ({
      ...(await convert({ amount: value, origin, target, dollarType }, signal)),
      amount: value,
      origin,
      target,
    }));
  }, [value, origin, target, dollarType, validation, run]);

  // Debounce while typing the amount (and on initial mount); run immediately on select/swap changes.
  useEffect(() => {
    const amountChanged = prevAmountRef.current !== amount;
    prevAmountRef.current = amount;
    const isInitial = !mountedRef.current;
    mountedRef.current = true;

    if (value === null || validation) {
      reset();
      return;
    }
    if (!isInitial && !amountChanged) {
      execute();
      return;
    }
    const id = setTimeout(execute, CONVERT_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [amount, value, validation, execute, reset]);

  const swap = () => {
    setOrigin(target);
    setTarget(origin);
    setSwapTurns((t) => t + 1);
  };

  const loading = status === 'loading';
  const usesDollar = data && (data.origin === 'USD' || data.target === 'USD');

  return (
    <section className="panel" aria-labelledby="convert-title">
      <div className="panel__head">
        <div>
          <h2 id="convert-title">Conversor</h2>
          <p className="muted small">Las conversiones con USD usan el dólar {dollarLabel(dollarType)}</p>
        </div>
      </div>

      <div className="converter">
        <form className="converter__form" onSubmit={(e) => e.preventDefault()} noValidate>
          <label className="field">
            <span className="field__label">Monto</span>
            <input
              className="input--lg num"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-invalid={Boolean(validation && amount.trim() && value === null)}
            />
          </label>

          <div className="converter__pair">
            <CurrencySelect label="De" value={origin} onChange={setOrigin} />
            <button
              type="button"
              className="icon-button converter__swap"
              onClick={swap}
              aria-label="Invertir monedas"
              title="Invertir monedas"
            >
              <SwapIcon style={{ transform: `rotate(${swapTurns * 180}deg)` }} />
            </button>
            <CurrencySelect label="A" value={target} onChange={setTarget} />
          </div>
        </form>

        <div className={`converter__result${loading ? ' is-refreshing' : ''}`} aria-live="polite" aria-busy={loading}>
          {validation && <ErrorMessage message={validation} />}
          {status === 'error' && <ErrorMessage message={error} onRetry={execute} />}

          {data && !validation && (
            <>
              <p className="muted num">{formatMoney(data.amount, data.origin)} =</p>
              <p className="converter__value">
                <AnimatedMoney value={data.result} currency={data.target} />
              </p>
              <p className="muted small num">
                1 {data.origin} = {formatMoney(data.result / data.amount, data.target)}
                {usesDollar && <> · Dólar {dollarLabel(data.using_dollar_type)}</>}
              </p>
            </>
          )}

          {!data && !validation && status !== 'error' && (
            <p className="muted">{value === null ? 'Ingresá un monto para convertir.' : 'Calculando…'}</p>
          )}
        </div>
      </div>
    </section>
  );
}
