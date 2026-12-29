"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, messageOf } from "@/lib/api";
import { DEMO_PASSWORD, DEMO_USERS } from "@/lib/demo";
import { DemoSheet } from "./demo-sheet";
import { GoogleIcon } from "./icons";
import { Avatar, Brand } from "./person";
import BlurText from "./react-bits/BlurText";
import DotGrid from "./react-bits/DotGrid";

export function LoginForm({ google, initialError }: { google: boolean; initialError: string }) {
  const router = useRouter();
  const [signup, setSignup] = useState(false);
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState("");

  async function enter(who: string, path: string, body: unknown) {
    setBusy(who);
    setError("");
    try {
      await api("POST", path, body);
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(messageOf(err));
      setBusy("");
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    enter("form", signup ? "/auth/signup" : "/auth/login", Object.fromEntries(new FormData(event.currentTarget)));
  }

  return (
    <main className="login">
      <DotGrid
        className="login-paper"
        dotSize={2}
        gap={22}
        baseColor="#c3c8da"
        activeColor="#1740c7"
        proximity={130}
        strength={0.5}
        shockStrength={2}
        intro={false}
      />
      <div className="login-story">
        <Brand />
        <h1 className="sr-only">Write it together. Lose nothing.</h1>
        <div className="headline" aria-hidden="true">
          <BlurText text="Write it together." delay={70} distance={24} blur={6} />
          <span className="marked">
            <BlurText text="Lose nothing." delay={110} distance={24} blur={6} />
          </span>
        </div>
        <p className="lede">Share a document, decide who can edit, and step back to any earlier version.</p>
        <DemoSheet />
      </div>

      <div className="login-card">
        <section aria-labelledby="demo-title">
          <h2 id="demo-title">Just looking? Step in as</h2>
          <ul className="demo-people">
            {DEMO_USERS.map((user) => (
              <li key={user.email}>
                <button
                  disabled={!!busy}
                  onClick={() => enter(user.email, "/auth/login", { email: user.email, password: DEMO_PASSWORD })}
                >
                  <Avatar name={user.name} size={36} />
                  <strong>{user.name.split(" ")[0]}</strong>
                  <span>{busy === user.email ? "Opening…" : user.hint}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="account-title">
          <h2 id="account-title">{signup ? "Create your account" : "Log in to your account"}</h2>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {google && (
            <a className="button wide" href="/api/auth/google">
              <GoogleIcon /> Continue with Google
            </a>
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
                aria-describedby={signup ? "password-hint" : undefined}
                required
              />
              {signup && <small id="password-hint">At least 8 characters</small>}
            </label>
            <button className="primary wide" disabled={!!busy}>
              {busy === "form" ? "One moment…" : signup ? "Create account" : "Log in"}
            </button>
          </form>
          <p className="switch">
            <button
              className="link"
              onClick={() => {
                setSignup(!signup);
                setError("");
              }}
            >
              {signup ? "I already have an account" : "Create an account"}
            </button>
            <a href="/privacy">Privacy</a>
          </p>
        </section>
      </div>
    </main>
  );
}
