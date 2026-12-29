import { Pool } from "pg";
import { DEMO_PASSWORD, DEMO_USERS } from "./demo";
import { hashPassword } from "./password";
import { WELCOME_DOC } from "./welcome";

export type Query = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;
type Db = { query: Query; tx: <T>(fn: (q: Query) => Promise<T>) => Promise<T> };

const SCHEMA = [
  `CREATE TABLE users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email text NOT NULL UNIQUE CHECK (email = lower(email)),
    name text NOT NULL,
    password_hash text,
    google_sub text UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE sessions (
    token_hash text PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
  )`,
  `CREATE TABLE login_failures (key text NOT NULL, at timestamptz NOT NULL DEFAULT now())`,
  `CREATE INDEX ON login_failures (key, at)`,
  `CREATE TABLE documents (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    title text NOT NULL,
    content jsonb NOT NULL,
    version int NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    updated_by uuid NOT NULL REFERENCES users
  )`,
  `CREATE INDEX ON documents (owner_id)`,
  `CREATE TABLE shares (
    document_id uuid NOT NULL REFERENCES documents ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('viewer', 'editor')),
    PRIMARY KEY (document_id, user_id)
  )`,
  `CREATE INDEX ON shares (user_id)`,
  `CREATE TABLE document_versions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id uuid NOT NULL REFERENCES documents ON DELETE CASCADE,
    content jsonb NOT NULL,
    edited_by uuid NOT NULL REFERENCES users,
    edited_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
  )`,
  `CREATE INDEX ON document_versions (document_id, created_at)`,
];

/** Added for live editing, after the first release, so these also run on databases that already exist. */
const LIVE_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS document_steps (
    document_id uuid NOT NULL REFERENCES documents ON DELETE CASCADE,
    version int NOT NULL,
    step jsonb NOT NULL,
    user_id uuid NOT NULL REFERENCES users,
    client text NOT NULL,
    PRIMARY KEY (document_id, version)
  )`,
  `CREATE TABLE IF NOT EXISTS presence (
    document_id uuid NOT NULL REFERENCES documents ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    client text NOT NULL,
    caret int,
    typing_at timestamptz,
    seen_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (document_id, user_id, client)
  )`,
];

// ponytail: only ever adds tables; move to a migration tool at the first change to an existing one.
async function setup(q: Query) {
  await q("SELECT pg_advisory_xact_lock(727401)"); // concurrent cold starts
  const [{ ready }] = await q<{ ready: boolean }>("SELECT to_regclass('document_versions') IS NOT NULL AS ready");
  if (!ready) await create(q);
  for (const statement of LIVE_SCHEMA) await q(statement);
}

async function create(q: Query) {
  for (const statement of SCHEMA) await q(statement);

  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const ids: string[] = [];
  for (const { name, email } of DEMO_USERS) {
    const [user] = await q<{ id: string }>(
      "INSERT INTO users (email, name, password_hash) VALUES ($1, $2, $3) RETURNING id",
      [email, name, passwordHash],
    );
    ids.push(user.id);
  }
  const [alice, bob, carol] = ids;
  const [doc] = await q<{ id: string }>(
    "INSERT INTO documents (owner_id, updated_by, title, content) VALUES ($1, $1, $2, $3::jsonb) RETURNING id",
    [alice, "Welcome to Ajaia Docs", JSON.stringify(WELCOME_DOC)],
  );
  await q("INSERT INTO shares (document_id, user_id, role) VALUES ($1, $2, 'editor'), ($1, $3, 'viewer')", [
    doc.id,
    bob,
    carol,
  ]);
}

async function connect(): Promise<Db> {
  let db: Db;
  if (process.env.DATABASE_URL) {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
    // Neon drops idle connections when it scales to zero; without a listener that would crash the process.
    pool.on("error", (err) => console.error("Idle database connection lost:", err.message));
    db = {
      query: async (sql, params) => (await pool.query(sql, params)).rows,
      tx: async (fn) => {
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          const result = await fn(async (sql, params) => (await client.query(sql, params)).rows);
          await client.query("COMMIT");
          return result;
        } catch (err) {
          await client.query("ROLLBACK").catch(() => {});
          throw err;
        } finally {
          client.release();
        }
      },
    };
  } else {
    if (process.env.VERCEL) throw new Error("DATABASE_URL is not set");
    const { PGlite } = await import("@electric-sql/pglite");
    const { mkdirSync } = await import("node:fs");
    const dir = process.env.PGLITE_DIR || ".data/pg";
    if (!dir.startsWith("memory:")) mkdirSync(dir, { recursive: true });
    const lite = await PGlite.create(dir);
    db = {
      query: async <T>(sql: string, params?: unknown[]) => (await lite.query<T>(sql, params as any[])).rows,
      tx: (fn) =>
        lite.transaction((t) =>
          fn(async <T>(sql: string, params?: unknown[]) => (await t.query<T>(sql, params as any[])).rows),
        ) as any,
    };
  }
  await db.tx(setup);
  return db;
}

// On globalThis so dev-server reloads reuse one connection.
const store = globalThis as unknown as { __db?: Promise<Db> };
function getDb() {
  store.__db ??= connect().catch((err) => {
    store.__db = undefined; // let the next request retry
    throw err;
  });
  return store.__db;
}

export const query: Query = async (sql, params) => (await getDb()).query(sql, params);
export const tx = async <T>(fn: (q: Query) => Promise<T>) => (await getDb()).tx(fn);
