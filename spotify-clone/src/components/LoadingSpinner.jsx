export default function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="state state--loading" role="status" aria-live="polite">
      <div className="spinner" />
      <div className="state__message">{label}</div>
    </div>
  );
}
