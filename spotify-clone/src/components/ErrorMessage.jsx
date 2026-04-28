export default function ErrorMessage({ error, onRetry }) {
  return (
    <div className="state error">
      <div className="state__mark state__mark--error" aria-hidden="true" />
      <div className="state__title">Something went wrong</div>
      <div className="state__message">{error?.message}</div>
      {onRetry && (
        <button className="btn btn--primary state__action" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
