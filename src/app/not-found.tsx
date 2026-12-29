import Link from "next/link";

export default function NotFound() {
  return (
    <main className="notice">
      <h1>We can’t open this page</h1>
      <p>The document doesn’t exist, or it isn’t shared with the account you’re using.</p>
      <Link className="button primary" href="/">
        Go to your documents
      </Link>
    </main>
  );
}
