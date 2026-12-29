"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="notice">
      <h1>Something went wrong</h1>
      <p>The page couldn’t load. Your saved documents are not affected.</p>
      <button className="primary" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
