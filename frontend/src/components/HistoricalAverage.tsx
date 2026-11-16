import { useEffect, useState, type FormEvent } from 'react';
import { getAverage, type AverageResponse } from '../api';
import { HISTORY_MAX_YEARS, dollarLabel, type DollarType } from '../constants';
import { useRequest } from '../hooks/useRequest';
import { addMonths, formatMoney, historyFloor, toISODate } from '../utils';
import { ErrorMessage } from './ErrorMessage';

interface Props {
  dollarType: DollarType;
}

export function HistoricalAverage({ dollarType }: Props) {
  const today = new Date();
  const maxDate = toISODate(today);
  const minDate = toISODate(historyFloor(today));

  const [dateStart, setDateStart] = useState(() => toISODate(addMonths(today, -1)));
  const [dateEnd, setDateEnd] = useState(maxDate);
  const [formError, setFormError] = useState<string | null>(null);
  const { status, data, error, run, reset } = useRequest<AverageResponse>();

  // A result computed for another dollar type would be misleading.
  useEffect(() => {
    reset();
  }, [dollarType, reset]);

  const invalid = (message: string) => {
    reset();
    setFormError(message);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!dateStart || !dateEnd) return invalid('Completá ambas fechas.');
    if (dateStart > dateEnd) return invalid('La fecha de inicio debe ser anterior o igual a la de fin.');
    if (dateStart < minDate) return invalid(`Solo hay datos de los últimos ${HISTORY_MAX_YEARS} años.`);
    setFormError(null);
    run((signal) => getAverage({ dateStart, dateEnd, type: dollarType }, signal));
  };

  const loading = status === 'loading';

  return (
    <section className="card">
      <h2>📅 Promedio histórico</h2>
      <p className="muted">
        Promedio del precio de venta del dólar <strong>{dollarLabel(dollarType)}</strong> (últimos{' '}
        {HISTORY_MAX_YEARS} años como máximo).
      </p>

      <form className="form" onSubmit={onSubmit} noValidate>
        <div className="form__row">
          <label className="field">
            <span className="field__label">Desde</span>
            <input
              type="date"
              value={dateStart}
              min={minDate}
              max={maxDate}
              onChange={(e) => setDateStart(e.target.value)}
            />
          </label>
          <label className="field">
            <span className="field__label">Hasta</span>
            <input
              type="date"
              value={dateEnd}
              min={minDate}
              max={maxDate}
              onChange={(e) => setDateEnd(e.target.value)}
            />
          </label>
        </div>
        <button type="submit" className="button" disabled={loading}>
          {loading ? 'Calculando…' : 'Calcular'}
        </button>
      </form>

      {formError && <ErrorMessage message={formError} />}
      {status === 'error' && <ErrorMessage message={error} />}

      {status === 'success' && (
        <div className="result" aria-live="polite">
          <p className="result__value">{formatMoney(data.average)}</p>
          <p className="muted">
            Promedio {dollarLabel(data.type)} · {data.days} {data.days === 1 ? 'día' : 'días'} con cotización
          </p>
        </div>
      )}
    </section>
  );
}
