import { useEffect, useState, type FormEvent } from 'react';
import { convert, type ConvertResponse } from '../api';
import { CURRENCIES, dollarLabel, type CurrencyCode, type DollarType } from '../constants';
import { useRequest } from '../hooks/useRequest';
import { formatMoney } from '../utils';
import { ErrorMessage } from './ErrorMessage';

interface Props {
  dollarType: DollarType;
}

interface Converted extends ConvertResponse {
  amount: number;
  origin: CurrencyCode;
  target: CurrencyCode;
}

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
  const [formError, setFormError] = useState<string | null>(null);
  const { status, data, error, run, reset } = useRequest<Converted>();

  useEffect(() => {
    reset();
  }, [dollarType, reset]);

  const invalid = (message: string) => {
    reset();
    setFormError(message);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const value = Number(amount.replace(',', '.'));
    if (!amount.trim() || !Number.isFinite(value) || value <= 0) {
      return invalid('Ingresá un monto mayor a cero.');
    }
    if (origin === target) return invalid('Elegí dos monedas distintas.');
    setFormError(null);
    run(async (signal) => ({
      ...(await convert({ amount: value, origin, target, dollarType }, signal)),
      amount: value,
      origin,
      target,
    }));
  };

  const swap = () => {
    setOrigin(target);
    setTarget(origin);
  };

  const loading = status === 'loading';

  return (
    <section className="card">
      <h2>🔄 Conversor</h2>

      <form className="form" onSubmit={onSubmit} noValidate>
        <label className="field">
          <span className="field__label">Monto</span>
          <input
            type="text"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>

        <div className="form__row form__row--currencies">
          <CurrencySelect label="De" value={origin} onChange={setOrigin} />
          <button type="button" className="button button--icon" onClick={swap} aria-label="Invertir monedas">
            ⇄
          </button>
          <CurrencySelect label="A" value={target} onChange={setTarget} />
        </div>

        <button type="submit" className="button" disabled={loading}>
          {loading ? 'Convirtiendo…' : 'Convertir'}
        </button>
      </form>

      {formError && <ErrorMessage message={formError} />}
      {status === 'error' && <ErrorMessage message={error} />}

      {status === 'success' && (
        <div className="result" aria-live="polite">
          <p className="muted">{formatMoney(data.amount, data.origin)} =</p>
          <p className="result__value">{formatMoney(data.result, data.target)}</p>
          {(data.origin === 'USD' || data.target === 'USD') && (
            <p className="muted">Usando dólar {dollarLabel(data.using_dollar_type)}</p>
          )}
        </div>
      )}
    </section>
  );
}
