"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, messageOf } from "@/lib/api";
import { DEMO_PASSWORD, DEMO_USERS } from "@/lib/demo";
import { DemoSheet } from "./demo-sheet";
import { ArrowIcon, EyeIcon, EyeOffIcon, GoogleIcon } from "./icons";
import { Avatar, Brand } from "./person";
import BlurText from "./react-bits/BlurText";
import GradientWaves from "./react-bits/GradientWaves";

export function LoginForm({ google, initialError }: { google: boolean; initialError: string }) {
  const router = useRouter();
  const [signup, setSignup] = useState(false);
  const [reveal, setReveal] = useState(false);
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
      <GradientWaves
        className="login-dunes"
        backgroundColor="#080b1c"
        horizonColor="#16277d"
        waveColor="#2450f0"
        crestColor="#dfe7ff"
        brightness={1.35}
        speed={0.35}
        dpr={1}
      />
      <div className="login-story">
        <div className="login-top">
          <Brand />
          <a href="/privacy">Privacy</a>
        </div>
        <div className="headline" aria-hidden="true">
          <BlurText text="Write it together." delay={70} distance={24} blur={6} />
          <span className="marked">
            <BlurText text="Lose nothing." delay={110} distance={24} blur={6} />
          </span>
        </div>
        <DemoSheet />
      </div>

      <div className="login-panel">
        <div className="login-body">
          <h1>{signup ? "Create your account" : "Welcome back"}</h1>
          <p className="login-sub">
            {signup ? "Your writing is saved as you type." : "Log in to pick up where you left off."}
          </p>

          {google && (
            <>
              <a className="button wide" href="/api/auth/google">
                <GoogleIcon /> Continue with Google
              </a>
              <p className="or">or use your email</p>
            </>
          )}

          <form onSubmit={submit}>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="fields">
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
              <div className="password">
                <label>
                  {signup ? "Password, at least 8 characters" : "Password"}
                  <input
                    name="password"
                    type={reveal ? "text" : "password"}
                    autoComplete={signup ? "new-password" : "current-password"}
                    minLength={signup ? 8 : undefined}
                    required
                  />
                </label>
                <button type="button" aria-label="Show password" aria-pressed={reveal} onClick={() => setReveal(!reveal)}>
                  {reveal ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
            </div>
            <button className="primary wide go" disabled={!!busy}>
              {busy === "form" ? "One moment…" : signup ? "Create account" : "Log in"}
              <ArrowIcon />
            </button>
          </form>

          <p className="switch">
            {signup ? "Already have an account?" : "New to Ajaia Docs?"}{" "}
            <button
              className="link"
              onClick={() => {
                setSignup(!signup);
                setError("");
              }}
            >
              {signup ? "Log in" : "Create an account"}
            </button>
          </p>
        </div>

        <section className="demo" aria-labelledby="demo-title">
          <h2 id="demo-title">Just reviewing? Go straight in as</h2>
          <ul>
            {DEMO_USERS.map((user) => (
              <li key={user.email}>
                <button
                  disabled={!!busy}
                  onClick={() => enter(user.email, "/auth/login", { email: user.email, password: DEMO_PASSWORD })}
                >
                  <Avatar name={user.name} size={32} />
                  <span>
                    <strong>{user.name.split(" ")[0]}</strong>
                    {busy === user.email ? "Opening…" : user.hint}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
