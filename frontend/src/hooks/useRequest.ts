import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../api';

type State<T> =
  | { status: 'idle'; data: null; error: null }
  | { status: 'loading'; data: T | null; error: null }
  | { status: 'success'; data: T; error: null }
  | { status: 'error'; data: null; error: string };

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Ocurrió un error inesperado.';
}

/**
 * Runs async requests, keeping only the latest one: starting a new request (or unmounting)
 * aborts the previous, so stale responses never overwrite fresh state.
 */
export function useRequest<T>() {
  const [state, setState] = useState<State<T>>({ status: 'idle', data: null, error: null });
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const run = useCallback(async (fn: (signal: AbortSignal) => Promise<T>) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setState((prev) => ({ status: 'loading', data: prev.data, error: null }));

    try {
      const data = await fn(controller.signal);
      if (!controller.signal.aborted) setState({ status: 'success', data, error: null });
    } catch (err) {
      if (!controller.signal.aborted) setState({ status: 'error', data: null, error: errorMessage(err) });
    }
  }, []);

  const reset = useCallback(() => {
    controllerRef.current?.abort();
    setState({ status: 'idle', data: null, error: null });
  }, []);

  return { ...state, run, reset };
}
