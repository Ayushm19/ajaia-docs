import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { query } from "./db";
import { HttpError } from "./errors";
import { hashPassword, verifyPassword } from "./password";

export type User = { id: string; name: string; email: string };

const COOKIE = "session";
const SESSION_DAYS = 14;
const MAX_FAILURES = 10;
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

function credentials(input: { email?: unknown; password?: unknown }) {
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, "Enter a valid email address.");
  }
  if (typeof input.password !== "string" || !input.password || input.password.length > 200) {
    throw new HttpError(400, "Enter your password.");
  }
  return { email, password: input.password };
}

export async function signUp(input: { email?: unknown; password?: unknown; name?: unknown }): Promise<User> {
  const { email, password } = credentials(input);
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (!name || name.length > 80) throw new HttpError(400, "Enter your name (80 characters or fewer).");
  if (password.length < 8) throw new HttpError(400, "Use a password of at least 8 characters.");
  const [user] = await query<User>(
    `INSERT INTO users (email, name, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO NOTHING RETURNING id, name, email`,
    [email, name, await hashPassword(password)],
  );
  if (!user) throw new HttpError(409, "An account with this email already exists. Log in instead.");
  return user;
}

const unknownUserHash = hashPassword("no such user"); // keeps timing the same when the email is unknown

export async function logIn(input: { email?: unknown; password?: unknown }, ip: string): Promise<User> {
  const { email, password } = credentials(input);
  const key = sha256(`${ip}|${email}`);
  await query("DELETE FROM login_failures WHERE at < now() - interval '15 minutes'");
  const [{ failures }] = await query<{ failures: number }>(
    "SELECT count(*)::int AS failures FROM login_failures WHERE key = $1",
    [key],
  );
  if (failures >= MAX_FAILURES) throw new HttpError(429, "Too many attempts. Try again in 15 minutes.");

  const [user] = await query<User & { password_hash: string | null }>(
    "SELECT id, name, email, password_hash FROM users WHERE email = $1",
    [email],
  );
  const matches = await verifyPassword(password, user?.password_hash ?? (await unknownUserHash));
  if (!user?.password_hash || !matches) {
    await query("INSERT INTO login_failures (key) VALUES ($1)", [key]);
    throw new HttpError(401, "Wrong email or password.");
  }
  return { id: user.id, name: user.name, email: user.email };
}

/** Called only with a profile Google has verified. */
export async function logInWithGoogle(profile: { sub: string; email: string; name: string }): Promise<User> {
  const [known] = await query<User>("SELECT id, name, email FROM users WHERE google_sub = $1", [profile.sub]);
  if (known) return known;
  const [created] = await query<User>(
    `INSERT INTO users (email, name, google_sub) VALUES ($1, $2, $3)
     ON CONFLICT DO NOTHING RETURNING id, name, email`,
    [profile.email.toLowerCase(), profile.name.slice(0, 80), profile.sub],
  );
  // We never verified who created the password account, so linking the two could hand it to the wrong person.
  if (!created) throw new HttpError(409, "This email already has a password account. Log in with your password.");
  return created;
}

export async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await query("DELETE FROM sessions WHERE expires_at < now()");
  await query(
    `INSERT INTO sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, now() + interval '${SESSION_DAYS} days')`,
    [sha256(token), userId],
  );
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax", // also blocks cross-site POSTs, so the API needs no separate CSRF token
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await query("DELETE FROM sessions WHERE token_hash = $1", [sha256(token)]);
  jar.delete(COOKIE);
}

export async function currentUser(): Promise<User | undefined> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return undefined;
  const [user] = await query<User>(
    `SELECT u.id, u.name, u.email FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [sha256(token)],
  );
  return user;
}

export const googleEnabled = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
