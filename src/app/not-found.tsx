import Link from "next/link";
export default function NotFound() {
  return (
    <div className="empty-state card">
      <h1>That record isn’t here</h1>
      <p>It may have been removed or the address may be incorrect.</p>
      <Link className="button button-primary" href="/dashboard">
        Back to dashboard
      </Link>
    </div>
  );
}
