import { access, editDocument, type Role } from "./documents";
import { query, tx, type Query } from "./db";
import { HttpError } from "./errors";

/** Someone else who has the document open. */
export type Person = { client: string; name: string; caret: number | null; typing: boolean };
export type LiveReply = {
  /** Edits made since the version the caller has. `mine` marks the caller's own. */
  steps: { step: any; mine: boolean }[];
  title: string;
  people: Person[];
  /** Send this back as `known` to be answered only when something changes. */
  known: string;
};

const HOLD_MS = 4000;
const CHECK_MS = 150;

/**
 * One request does everything live editing needs: it hands over the caller's edits, says they are here,
 * and returns what others did since `version`.
 *
 * Edits are accepted only on top of the current version. If someone else was first, nothing is saved and the
 * reply carries their edits; the caller's editor moves its own on top of them and sends again.
 */
export async function sync(userId: string, id: string, input: Record<string, unknown>): Promise<LiveReply | {}> {
  const { client, version, steps = [], caret = null, known, leave } = input;
  const isPosition = (value: unknown) => Number.isInteger(value) && (value as number) >= 0 && (value as number) < 1e8;
  if (typeof client !== "string" || !/^[\w-]{8,64}$/.test(client)) throw new HttpError(400, "Unknown editor.");
  if (leave) {
    await access(query, userId, id, "viewer");
    await query("DELETE FROM presence WHERE document_id = $1 AND user_id = $2 AND client = $3", [id, userId, client]);
    return {};
  }
  if (!isPosition(version) || (caret !== null && !isPosition(caret)) || !Array.isArray(steps)) {
    throw new HttpError(400, "That edit is not valid.");
  }

  const here = (q: Query, role: Role, current: number, typed: boolean) =>
    q(
      `INSERT INTO presence (document_id, user_id, client, caret, typing_at)
       VALUES ($1, $2, $3, $4, CASE WHEN $5 THEN now() END)
       ON CONFLICT (document_id, user_id, client) DO UPDATE SET seen_at = now(),
         caret = CASE WHEN $6 THEN excluded.caret ELSE presence.caret END,
         typing_at = coalesce(excluded.typing_at, presence.typing_at)`,
      // a position only means something in the version it was measured in
      [id, userId, client, role === "viewer" ? null : caret, typed, current === version],
    );

  if (steps.length) {
    await tx(async (q) => {
      const doc = await access(q, userId, id, "editor", true);
      if (doc.version !== version) return;
      await editDocument(q, userId, doc, steps, client);
      await here(q, doc.role, version, true);
      await q("DELETE FROM presence WHERE document_id = $1 AND seen_at < now() - interval '1 minute'", [id]);
    });
  } else {
    const doc = await access(query, userId, id, "viewer");
    await here(query, doc.role, doc.version, false);
  }

  for (const started = Date.now(); ; await new Promise((resolve) => setTimeout(resolve, CHECK_MS))) {
    const [now] = await query<Omit<LiveReply, "known"> & { version: number }>(
      `SELECT d.title, d.version,
         (SELECT coalesce(jsonb_agg(jsonb_build_object('step', step, 'mine', user_id = $2 AND client = $3)
                                    ORDER BY s.version), '[]')
          FROM document_steps s WHERE document_id = d.id AND s.version > $4) AS steps,
         (SELECT coalesce(jsonb_agg(jsonb_build_object('client', client, 'name', u.name, 'caret', caret,
                                    'typing', coalesce(typing_at > now() - interval '2 seconds', false))
                                    ORDER BY u.name, client), '[]')
          FROM presence JOIN users u ON u.id = user_id
          WHERE document_id = d.id AND NOT (user_id = $2 AND client = $3)
            AND seen_at > now() - interval '8 seconds') AS people
       FROM documents d WHERE d.id = $1`,
      [id, userId, client, version],
    );
    if (!now) throw new HttpError(404, "This document was deleted.");
    if ((version as number) + now.steps.length !== now.version) {
      throw new HttpError(409, "This document changed too much while you were away.");
    }
    const { version: _, ...reply } = now;
    const state = JSON.stringify([reply.title, reply.people]);
    if (reply.steps.length || state !== known || Date.now() - started > HOLD_MS) return { ...reply, known: state };
  }
}
