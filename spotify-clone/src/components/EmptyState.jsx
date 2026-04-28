export default function EmptyState({ title = 'Nothing here yet', message }) {
  return (
    <div className="state">
      <div className="state__mark" aria-hidden="true" />
      <div className="state__title">{title}</div>
      {message && <div className="state__message">{message}</div>}
    </div>
  );
}
