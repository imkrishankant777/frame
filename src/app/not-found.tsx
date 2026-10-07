import Link from "next/link";
export default function NotFound() {
  return (
    <main className="error-page">
      <h1>This page isn’t here.</h1>
      <Link className="primary" href="/">
        Back to your workspace
      </Link>
    </main>
  );
}
