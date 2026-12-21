"use client";
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="recovery card">
      <h1>We couldn’t open this view</h1>
      <p>
        Your records have not been cleared. Check that the data folder is writable and another
        server is not using it, then try again.
      </p>
      <button className="button button-primary" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
