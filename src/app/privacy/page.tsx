import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy · Ajaia Docs" };

export default function Privacy() {
  return (
    <main className="notice prose">
      <h1>Privacy</h1>
      <p>Ajaia Docs is a demonstration project built for a job assessment. Please don’t store sensitive information in it.</p>
      <h2>What is stored</h2>
      <p>
        Your name, your email address and the documents you write or import. If you choose a password, only a scrambled
        (hashed) form of it is kept. If you continue with Google, the app receives your name, email address and Google
        account ID, and nothing else from your Google account.
      </p>
      <h2>Who can see it</h2>
      <p>
        Only people you share a document with can open it. They can see your name and email address. The data is hosted by
        Vercel and Neon. It is not sold, used for advertising or passed to anyone else.
      </p>
      <h2>Cookies</h2>
      <p>One cookie keeps you logged in, and a second lasts a few minutes during Google sign-in. There is no tracking.</p>
      <h2>Deleting your data</h2>
      <p>
        You can delete your own documents at any time. To have your account removed, open an issue on{" "}
        <a href="https://github.com/Ayushm19/ajaia-docs/issues">the project’s GitHub page</a>.
      </p>
      <Link className="button" href="/">
        Back to the app
      </Link>
    </main>
  );
}
