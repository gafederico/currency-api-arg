import { DOLLAR_TYPES, isDollarType, type DollarType } from '../constants';

interface Props {
  value: DollarType;
  onChange: (value: DollarType) => void;
}

export function DollarTypeSelect({ value, onChange }: Props) {
  return (
    <label className="field field--inline">
      <span className="field__label">Tipo de dólar</span>
      <select
        value={value}
        onChange={(e) => {
          if (isDollarType(e.target.value)) onChange(e.target.value);
        }}
      >
        {DOLLAR_TYPES.map((t) => (
          <option key={t.value} value={t.value}>
            {t.label}
          </option>
        ))}
      </select>
    </label>
  );
}
