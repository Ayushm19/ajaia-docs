"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, messageOf } from "@/lib/api";
import { DEMO_PASSWORD, DEMO_USERS } from "@/lib/demo";

export function LoginForm({ google, initialError }: { google: boolean; initialError: string }) {
  const router = useRouter();
  const [signup, setSignup] = useState(false);
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);

  async function enter(path: string, body: unknown) {
    setBusy(true);
    setError("");
    try {
      await api("POST", path, body);
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    enter(signup ? "/auth/signup" : "/auth/login", Object.fromEntries(new FormData(event.currentTarget)));
  }

  return (
    <main className="login">
      <section className="login-card">
        <p className="brand">Ajaia Docs</p>
        <h1>{signup ? "Create your account" : "Log in"}</h1>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <form onSubmit={submit}>
          {signup && (
            <label>
              Name
              <input name="name" autoComplete="name" maxLength={80} required />
            </label>
          )}
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={signup ? "new-password" : "current-password"}
              minLength={signup ? 8 : undefined}
              required
            />
            {signup && <small>At least 8 characters</small>}
          </label>
          <button className="primary" disabled={busy}>
            {busy ? "One moment…" : signup ? "Create account" : "Log in"}
          </button>
        </form>
        {google && (
          <a className="button wide" href="/api/auth/google">
            Continue with Google
          </a>
        )}
        <p className="switch">
          {signup ? "Already have an account?" : "New here?"}{" "}
          <button
            className="link"
            onClick={() => {
              setSignup(!signup);
              setError("");
            }}
          >
            {signup ? "Log in" : "Create an account"}
          </button>
          {" · "}
          <a href="/privacy">Privacy</a>
        </p>
      </section>
      <section className="demo">
        <h2>Reviewing this app?</h2>
        <p>Use a demo account. Open a second one in a private window to see sharing from both sides.</p>
        <ul>
          {DEMO_USERS.map((user) => (
            <li key={user.email}>
              <button
                disabled={busy}
                onClick={() => enter("/auth/login", { email: user.email, password: DEMO_PASSWORD })}
              >
                <strong>{user.name}</strong>
                <span>{user.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
