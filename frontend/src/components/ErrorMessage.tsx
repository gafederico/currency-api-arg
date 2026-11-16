import { AlertIcon } from './icons';

interface Props {
  message: string;
  onRetry?: () => void;
}

export function ErrorMessage({ message, onRetry }: Props) {
  return (
    <div className="error" role="alert">
      <AlertIcon className="error__icon" />
      <span className="error__text">{message}</span>
      {onRetry && (
        <button type="button" className="button button--ghost" onClick={onRetry}>
          Reintentar
        </button>
      )}
    </div>
  );
}
