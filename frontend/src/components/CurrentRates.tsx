import { useCallback, useEffect } from 'react';
import { getDollarRates, type DollarRate } from '../api';
import { dollarLabel, isDollarType, type DollarType } from '../constants';
import { useRequest } from '../hooks/useRequest';
import { formatDateTime, formatMoney } from '../utils';
import { ErrorMessage } from './ErrorMessage';

interface Props {
  selected: DollarType;
}

export function CurrentRates({ selected }: Props) {
  const { status, data: rates, error, run } = useRequest<DollarRate[]>();

  const load = useCallback(() => run((signal) => getDollarRates(signal)), [run]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section className="card">
      <h2>💵 Cotizaciones del día</h2>

      {status === 'loading' && !rates && <p className="muted" role="status">Cargando cotizaciones…</p>}
      {status === 'error' && <ErrorMessage message={error} onRetry={load} />}

      {rates && (
        <ul className="rates-grid" aria-busy={status === 'loading'}>
          {rates.map((rate) => {
            const isSelected = rate.casa === selected;
            return (
              <li
                key={rate.casa}
                className={`rate-card${isSelected ? ' rate-card--selected' : ''}`}
                aria-current={isSelected ? 'true' : undefined}
              >
                <h3 className="rate-card__title">{isDollarType(rate.casa) ? dollarLabel(rate.casa) : rate.nombre}</h3>
                <dl className="rate-card__prices">
                  <div>
                    <dt>Compra</dt>
                    <dd>{formatMoney(rate.compra)}</dd>
                  </div>
                  <div>
                    <dt>Venta</dt>
                    <dd>{formatMoney(rate.venta)}</dd>
                  </div>
                </dl>
                <small className="muted">Actualizado: {formatDateTime(rate.fechaActualizacion)}</small>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
