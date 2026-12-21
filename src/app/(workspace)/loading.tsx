export default function Loading() {
  return (
    <div role="status" aria-label="Loading workspace">
      <div className="skeleton" style={{ height: 80, marginBottom: 24 }} />
      <div className="stats-grid">
        {[1, 2, 3, 4].map((n) => (
          <div className="skeleton" key={n} style={{ height: 120 }} />
        ))}
      </div>
      <div className="skeleton" style={{ height: 320, marginTop: 24 }} />
    </div>
  );
}
