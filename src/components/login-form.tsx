"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, messageOf } from "@/lib/api";
import { DEMO_PASSWORD, DEMO_USERS } from "@/lib/demo";
import { EyeIcon, EyeOffIcon, GoogleIcon } from "./icons";
import { LoginStage } from "./login-stage";
import { Avatar, Brand } from "./person";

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
      <div className="login-side">
        <Brand />
        <div className="login-body">
          <h1>{signup ? "Create your account" : "Welcome back"}</h1>
          <p className="login-switch">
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
          </p>

          {google && (
            <>
              <a className="button wide" href="/api/auth/google">
                <GoogleIcon /> Continue with Google
              </a>
              <p className="or">or</p>
            </>
          )}

          <form onSubmit={submit}>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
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
                <span>Password {signup && <small>At least 8 characters</small>}</span>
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
            <button className="primary wide" disabled={!!busy}>
              {busy === "form" ? "One moment…" : signup ? "Create account" : "Log in"}
            </button>
          </form>

          {!signup && (
            <section className="demo" aria-labelledby="demo-title">
              <h2 id="demo-title">Or try a demo account</h2>
              <ul>
                {DEMO_USERS.map((user) => (
                  <li key={user.email}>
                    <button
                      disabled={!!busy}
                      onClick={() => enter(user.email, "/auth/login", { email: user.email, password: DEMO_PASSWORD })}
                    >
                      <Avatar name={user.name} size={26} />
                      <span>
                        {user.name.split(" ")[0]}
                        <small>{busy === user.email ? "Opening…" : user.hint}</small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <a className="login-privacy" href="/privacy">
          Privacy
        </a>
      </div>
      <LoginStage />
    </main>
  );
}
