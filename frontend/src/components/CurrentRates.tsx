import { useCallback, useEffect, type CSSProperties } from 'react';
import { getDollarRates, type DollarRate } from '../api';
import { dollarLabel, isDollarType, type DollarType } from '../constants';
import { useRequest } from '../hooks/useRequest';
import { formatMoney, formatPercent, formatTime } from '../utils';
import { AnimatedMoney } from './AnimatedMoney';
import { ErrorMessage } from './ErrorMessage';
import { RefreshIcon } from './icons';

interface Props {
  selected: DollarType;
  onSelect: (type: DollarType) => void;
}

const rateName = (rate: DollarRate) => (isDollarType(rate.casa) ? dollarLabel(rate.casa) : rate.nombre);

function GapBadge({ rate, oficial }: { rate: DollarRate; oficial?: DollarRate }) {
  if (!oficial || oficial.venta == null || oficial.venta <= 0 || rate.venta == null) return null;
  if (rate.casa === 'oficial') return <span className="badge badge--neutral">Referencia</span>;
  const gap = rate.venta / oficial.venta - 1;
  return (
    <span className={`badge ${gap >= 0 ? 'badge--up' : 'badge--down'}`} title="Brecha contra el oficial (venta)">
      {formatPercent(gap)}
    </span>
  );
}

function RatesSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="hero skeleton skeleton--hero" />
      <div className="rates-grid">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="skeleton skeleton--rate" />
        ))}
      </div>
    </div>
  );
}

export function CurrentRates({ selected, onSelect }: Props) {
  const { status, data: rates, error, run } = useRequest<DollarRate[]>();
  const load = useCallback(() => run((signal) => getDollarRates(signal)), [run]);

  useEffect(() => {
    load();
  }, [load]);

  const loading = status === 'loading';
  const oficial = rates?.find((r) => r.casa === 'oficial');
  const hero = rates?.find((r) => r.casa === selected) ?? rates?.[0];
  const lastUpdate = rates?.reduce<string | null>((latest, r) => {
    const ts = Date.parse(r.fechaActualizacion);
    if (Number.isNaN(ts)) return latest;
    return !latest || ts > Date.parse(latest) ? r.fechaActualizacion : latest;
  }, null);

  return (
    <section className="panel" aria-labelledby="rates-title">
      <div className="panel__head">
        <div>
          <h2 id="rates-title">Cotizaciones</h2>
          {lastUpdate && <p className="muted small">Última actualización {formatTime(lastUpdate)} hs</p>}
        </div>
        <button
          type="button"
          className={`icon-button${loading ? ' is-spinning' : ''}`}
          onClick={load}
          disabled={loading}
          aria-label="Actualizar cotizaciones"
          title="Actualizar"
        >
          <RefreshIcon />
        </button>
      </div>

      {loading && !rates && (
        <>
          <p className="visually-hidden" role="status">
            Cargando cotizaciones…
          </p>
          <RatesSkeleton />
        </>
      )}
      {status === 'error' && <ErrorMessage message={error} onRetry={load} />}

      {rates && hero && (
        <div className={loading ? 'is-refreshing' : undefined} aria-busy={loading}>
          <article className="hero" key={hero.casa} aria-label={`Dólar ${rateName(hero)}`}>
            <div className="hero__top">
              <span className="hero__label">Dólar {rateName(hero)}</span>
              <GapBadge rate={hero} oficial={oficial} />
            </div>
            <div className="hero__price">
              {hero.venta != null ? <AnimatedMoney value={hero.venta} /> : <span className="num">—</span>}
              <span className="hero__unit">venta</span>
            </div>
            <dl className="hero__meta">
              <div>
                <dt>Compra</dt>
                <dd className="num">{hero.compra != null ? formatMoney(hero.compra) : '—'}</dd>
              </div>
              <div>
                <dt>Spread</dt>
                <dd className="num">
                  {hero.venta != null && hero.compra != null ? formatMoney(hero.venta - hero.compra) : '—'}
                </dd>
              </div>
              <div>
                <dt>Actualizado</dt>
                <dd className="num">{formatTime(hero.fechaActualizacion) || '—'} hs</dd>
              </div>
            </dl>
          </article>

          <ul className="rates-grid" aria-label="Todos los tipos de dólar">
            {rates.map((rate, i) => {
              const isSelected = rate.casa === selected;
              const selectable = isDollarType(rate.casa);
              return (
                <li key={rate.casa} style={{ '--i': i } as CSSProperties}>
                  <button
                    type="button"
                    className="rate"
                    aria-pressed={isSelected}
                    disabled={!selectable}
                    onClick={() => isDollarType(rate.casa) && onSelect(rate.casa)}
                  >
                    <span className="rate__top">
                      <span className="rate__name">{rateName(rate)}</span>
                      <GapBadge rate={rate} oficial={oficial} />
                    </span>
                    <span className="rate__price num">{rate.venta != null ? formatMoney(rate.venta) : '—'}</span>
                    <span className="rate__sub muted num">
                      Compra {rate.compra != null ? formatMoney(rate.compra) : '—'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
