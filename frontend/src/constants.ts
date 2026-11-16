export const DOLLAR_TYPES = [
  { value: 'oficial', label: 'Oficial' },
  { value: 'blue', label: 'Blue' },
  { value: 'bolsa', label: 'MEP' },
  { value: 'contadoconliqui', label: 'CCL' },
  { value: 'mayorista', label: 'Mayorista' },
  { value: 'cripto', label: 'Cripto' },
  { value: 'tarjeta', label: 'Tarjeta' },
] as const;

export type DollarType = (typeof DOLLAR_TYPES)[number]['value'];

export const DEFAULT_DOLLAR_TYPE: DollarType = 'oficial';

export function isDollarType(value: unknown): value is DollarType {
  return DOLLAR_TYPES.some((t) => t.value === value);
}

export function dollarLabel(value: DollarType): string {
  return DOLLAR_TYPES.find((t) => t.value === value)?.label ?? value;
}

export const CURRENCIES = [
  { value: 'ARS', label: 'Peso argentino' },
  { value: 'USD', label: 'Dólar' },
  { value: 'EUR', label: 'Euro' },
  { value: 'BRL', label: 'Real' },
  { value: 'CLP', label: 'Peso chileno' },
  { value: 'UYU', label: 'Peso uruguayo' },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]['value'];

/** Must match HISTORY_MAX_YEARS in backend/main.py */
export const HISTORY_MAX_YEARS = 4;
