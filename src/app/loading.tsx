export default function Loading() {
  return (
    <main
      className="loading-page"
      aria-busy="true"
      aria-label="Loading workspace"
    >
      <div className="skeleton" />
      <div className="skeleton" />
      <div className="skeleton" />
    </main>
  );
}
