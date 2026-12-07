import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { getAverage, type AverageResponse } from '../api';
import { HISTORY_MAX_YEARS, dollarLabel, type DollarType } from '../constants';
import { useRequest } from '../hooks/useRequest';
import { addMonths, formatMoney, formatPercent, historyFloor, toISODate } from '../utils';
import { AnimatedMoney } from './AnimatedMoney';
import { AreaChart } from './AreaChart';
import { ErrorMessage } from './ErrorMessage';

interface Props {
  dollarType: DollarType;
}

const PRESETS = [
  { id: '1m', label: '1M', months: 1 },
  { id: '3m', label: '3M', months: 3 },
  { id: '6m', label: '6M', months: 6 },
  { id: '1y', label: '1A', months: 12 },
  { id: 'max', label: `${HISTORY_MAX_YEARS}A`, months: 12 * HISTORY_MAX_YEARS },
] as const;

type PresetId = (typeof PRESETS)[number]['id'];

function presetRange(months: number, today = new Date()) {
  return { start: toISODate(addMonths(today, -months)), end: toISODate(today) };
}

export function HistoricalAverage({ dollarType }: Props) {
  const today = new Date();
  const maxDate = toISODate(today);
  const minDate = toISODate(historyFloor(today));

  const [preset, setPreset] = useState<PresetId | null>('1m');
  const [query, setQuery] = useState(() => presetRange(1));
  const [draftStart, setDraftStart] = useState(query.start);
  const [draftEnd, setDraftEnd] = useState(query.end);
  const [formError, setFormError] = useState<string | null>(null);
  const { status, data, error, run } = useRequest<AverageResponse>();

  const load = useCallback(
    () => run((signal) => getAverage({ dateStart: query.start, dateEnd: query.end, type: dollarType }, signal)),
    [query, dollarType, run],
  );

  // Fetch whenever the committed range or the global dollar type changes.
  useEffect(() => {
    load();
  }, [load]);

  const choosePreset = (id: PresetId, months: number) => {
    const range = presetRange(months);
    setPreset(id);
    setFormError(null);
    setDraftStart(range.start);
    setDraftEnd(range.end);
    setQuery(range);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    let message: string | null = null;
    if (!draftStart || !draftEnd) message = 'Completá ambas fechas.';
    else if (draftStart > draftEnd) message = 'La fecha de inicio debe ser anterior o igual a la de fin.';
    else if (draftStart < minDate) message = `Solo hay datos de los últimos ${HISTORY_MAX_YEARS} años.`;
    setFormError(message);
    if (message) return;
    setPreset(null);
    setQuery({ start: draftStart, end: draftEnd });
  };

  const loading = status === 'loading';
  const series = data?.series ?? [];
  const change = series.length > 1 ? series[series.length - 1].value / series[0].value - 1 : null;

  return (
    <section className="panel" aria-labelledby="history-title">
      <div className="panel__head">
        <div>
          <h2 id="history-title">Histórico</h2>
          <p className="muted small">Precio de venta del dólar {dollarLabel(dollarType)}</p>
        </div>
        <div className="segmented" role="group" aria-label="Período">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className="segmented__item"
              aria-pressed={preset === p.id}
              onClick={() => choosePreset(p.id, p.months)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <form className="range-form" onSubmit={onSubmit} noValidate>
        <label className="field">
          <span className="field__label">Desde</span>
          <input
            type="date"
            value={draftStart}
            min={minDate}
            max={maxDate}
            onChange={(e) => setDraftStart(e.target.value)}
          />
        </label>
        <label className="field">
          <span className="field__label">Hasta</span>
          <input
            type="date"
            value={draftEnd}
            min={minDate}
            max={maxDate}
            onChange={(e) => setDraftEnd(e.target.value)}
          />
        </label>
        <button type="submit" className="button" disabled={loading}>
          Aplicar
        </button>
      </form>

      {formError && <ErrorMessage message={formError} />}
      {status === 'error' && <ErrorMessage message={error} onRetry={load} />}

      {loading && !data && (
        <div aria-hidden="true">
          <div className="stats">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="skeleton skeleton--stat" />
            ))}
          </div>
          <div className="skeleton skeleton--chart" />
        </div>
      )}

      {data && (
        <div className={loading ? 'is-refreshing' : undefined} aria-busy={loading}>
          <dl className="stats" aria-live="polite">
            <div className="stat stat--primary">
              <dt>Promedio</dt>
              <dd>
                <AnimatedMoney value={data.average} />
              </dd>
            </div>
            <div className="stat">
              <dt>Mínimo</dt>
              <dd className="num">{formatMoney(data.min)}</dd>
            </div>
            <div className="stat">
              <dt>Máximo</dt>
              <dd className="num">{formatMoney(data.max)}</dd>
            </div>
            <div className="stat">
              <dt>Variación</dt>
              <dd className={`num ${change === null ? '' : change >= 0 ? 'up' : 'down'}`}>
                {change === null ? '—' : formatPercent(change)}
              </dd>
            </div>
          </dl>
          <p className="muted small">
            {data.days} {data.days === 1 ? 'día' : 'días'} con cotización · Dólar {dollarLabel(data.type)}
          </p>
          {series.length > 0 && <AreaChart points={series} label={`Dólar ${dollarLabel(data.type)}`} />}
        </div>
      )}
    </section>
  );
}
