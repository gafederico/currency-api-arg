import { useCallback, useState } from 'react';
import { DEFAULT_DOLLAR_TYPE, isDollarType, type DollarType } from '../constants';

export const DOLLAR_TYPE_STORAGE_KEY = 'dollarType';

function readStored(): DollarType {
  try {
    const stored = localStorage.getItem(DOLLAR_TYPE_STORAGE_KEY);
    return isDollarType(stored) ? stored : DEFAULT_DOLLAR_TYPE;
  } catch {
    return DEFAULT_DOLLAR_TYPE;
  }
}

/** Global dollar type, remembered across visits. */
export function useDollarType() {
  const [value, setValue] = useState<DollarType>(readStored);

  const update = useCallback((next: DollarType) => {
    setValue(next);
    try {
      localStorage.setItem(DOLLAR_TYPE_STORAGE_KEY, next);
    } catch {
      // Storage unavailable (private mode, blocked): keep it in memory only.
    }
  }, []);

  return [value, update] as const;
}
