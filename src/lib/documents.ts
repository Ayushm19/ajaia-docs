import type { JSONContent } from "@tiptap/core";
import { applySteps, EMPTY_DOC, replaceAll, validateContent, validateTitle } from "./content";
import { query, tx, type Query } from "./db";
import { HttpError } from "./errors";

export type Role = "owner" | "editor" | "viewer";
export type DocumentSummary = {
  id: string;
  title: string;
  role: Role;
  owner_name: string;
  updated_at: string;
  share_count: number;
  excerpt: ExcerptLine[];
};
export type ExcerptLine = { kind: "heading" | "text" | "bullet" | "number"; text: string };
export type DocumentDetail = {
  id: string;
  title: string;
  content: JSONContent;
  version: number;
  role: Role;
  owner_name: string;
  owner_email: string;
  updated_at: string;
  updated_by: string;
};
export type Share = { user_id: string; name: string; email: string; role: "viewer" | "editor" };
export type Version = { id: string; content: JSONContent; edited_at: string; edited_by_name: string };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const SNAPSHOT_EVERY = "5 minutes";
const KEEP_VERSIONS = 50;
const KEEP_STEPS = 5000;

/**
 * Every read and write goes through here, so this is the only place access is decided.
 * A document you cannot see is reported as missing, so its existence is not revealed.
 */
export async function access(q: Query, userId: string, id: string, need: Role, lock = false): Promise<DocumentDetail> {
  const [doc] = UUID.test(id)
    ? await q<DocumentDetail>(
        `SELECT d.id, d.title, d.content, d.version, d.updated_at, d.updated_by,
                o.name AS owner_name, o.email AS owner_email,
                CASE WHEN d.owner_id = $2 THEN 'owner' ELSE s.role END AS role
         FROM documents d
         JOIN users o ON o.id = d.owner_id
         LEFT JOIN shares s ON s.document_id = d.id AND s.user_id = $2
         WHERE d.id = $1 AND (d.owner_id = $2 OR s.user_id IS NOT NULL)
         ${lock ? "FOR UPDATE OF d" : ""}`,
        [id, userId],
      )
    : [];
  if (!doc) throw new HttpError(404, "Document not found, or you no longer have access to it.");
  const rank = { viewer: 0, editor: 1, owner: 2 };
  if (rank[doc.role] < rank[need]) {
    throw new HttpError(403, need === "owner" ? "Only the owner can do this." : "You have view-only access.");
  }
  return doc;
}

export const getDocument = (userId: string, id: string) => access(query, userId, id, "viewer");

/** The first lines of a document, for its thumbnail. */
function excerptOf(blocks: JSONContent[], kind: ExcerptLine["kind"] = "text"): ExcerptLine[] {
  const lines: ExcerptLine[] = [];
  for (const block of blocks) {
    if (lines.length >= 9) break;
    if (block.type === "bulletList") lines.push(...excerptOf(block.content ?? [], "bullet"));
    else if (block.type === "orderedList") lines.push(...excerptOf(block.content ?? [], "number"));
    else if (block.content?.some((child) => child.type !== "text" && child.type !== "hardBreak")) {
      lines.push(...excerptOf(block.content, kind));
    } else {
      const text = (block.content ?? []).map((child) => child.text ?? " ").join("").slice(0, 140);
      if (text.trim()) lines.push({ kind: block.type === "heading" ? "heading" : kind, text });
    }
  }
  return lines.slice(0, 9);
}

export async function listDocuments(userId: string): Promise<DocumentSummary[]> {
  const rows = await query<Omit<DocumentSummary, "excerpt"> & { head: JSONContent[] }>(
    `SELECT d.id, d.title, d.updated_at, o.name AS owner_name,
            jsonb_path_query_array(d.content, '$.content[0 to 8]') AS head,
            CASE WHEN d.owner_id = $1 THEN 'owner' ELSE s.role END AS role,
            (SELECT count(*)::int FROM shares WHERE document_id = d.id) AS share_count
     FROM documents d
     JOIN users o ON o.id = d.owner_id
     LEFT JOIN shares s ON s.document_id = d.id AND s.user_id = $1
     WHERE d.owner_id = $1 OR s.user_id IS NOT NULL
     ORDER BY d.updated_at DESC`,
    [userId],
  );
  return rows.map(({ head, ...row }) => ({ ...row, excerpt: excerptOf(head) }));
}

export async function createDocument(userId: string, title: unknown = "", content: unknown = EMPTY_DOC) {
  const [doc] = await query<{ id: string }>(
    "INSERT INTO documents (owner_id, updated_by, title, content) VALUES ($1, $1, $2, $3::jsonb) RETURNING id",
    [userId, validateTitle(title), JSON.stringify(validateContent(content))],
  );
  return doc;
}

export async function renameDocument(userId: string, id: string, input: unknown) {
  const title = validateTitle(input);
  await tx(async (q) => {
    await access(q, userId, id, "editor", true);
    await q("UPDATE documents SET title = $2, updated_at = now() WHERE id = $1", [id, title]);
  });
  return { title };
}

export async function deleteDocument(userId: string, id: string) {
  await tx(async (q) => {
    await access(q, userId, id, "owner", true);
    await q("DELETE FROM documents WHERE id = $1", [id]);
  });
  return {};
}

async function snapshot(q: Query, doc: DocumentDetail) {
  await q(
    "INSERT INTO document_versions (document_id, content, edited_by, edited_at) VALUES ($1, $2::jsonb, $3, $4)",
    [doc.id, JSON.stringify(doc.content), doc.updated_by, doc.updated_at],
  );
  await q(
    `DELETE FROM document_versions WHERE id IN (
       SELECT id FROM document_versions WHERE document_id = $1 ORDER BY created_at DESC OFFSET ${KEEP_VERSIONS})`,
    [doc.id],
  );
}

/** Saves edits, and keeps them so that everyone else's open editor can follow along. */
async function writeSteps(q: Query, userId: string, doc: DocumentDetail, edit: ReturnType<typeof applySteps>, client: string) {
  const version = doc.version + edit.steps.length;
  await q(
    `INSERT INTO document_steps (document_id, version, step, user_id, client)
     SELECT $1, $2::int + n, step, $4, $5 FROM jsonb_array_elements($3::jsonb) WITH ORDINALITY AS t(step, n)`,
    [doc.id, doc.version, JSON.stringify(edit.steps), userId, client],
  );
  await q("DELETE FROM document_steps WHERE document_id = $1 AND version <= $2::int", [doc.id, version - KEEP_STEPS]);
  await q("UPDATE documents SET content = $2::jsonb, version = $3, updated_at = now(), updated_by = $4 WHERE id = $1", [
    doc.id,
    JSON.stringify(edit.content),
    version,
    userId,
  ]);
  const carets = await q<{ client: string; caret: number }>(
    "SELECT client, caret FROM presence WHERE document_id = $1 AND caret IS NOT NULL AND client <> $2",
    [doc.id, client],
  );
  for (const { client: other, caret } of carets) {
    const moved = edit.added.map(caret, -1);
    if (moved !== caret) {
      await q("UPDATE presence SET caret = $3 WHERE document_id = $1 AND client = $2", [doc.id, other, moved]);
    }
  }
}

type Edit = { steps: unknown; client: string; since: unknown[] };

/** Saves edits from an open editor, first keeping a copy if they could cost someone work. */
export async function editDocument(q: Query, userId: string, doc: DocumentDetail, { steps, client, since }: Edit) {
  const edit = applySteps(doc.content, steps, since);
  let removed = 0;
  for (const map of edit.added.maps) map.forEach((from, to) => (removed += to - from));
  const [{ recent, handover }] = await q<{ recent: boolean; handover: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM document_versions
              WHERE document_id = $1 AND created_at > now() - interval '${SNAPSHOT_EVERY}') AS recent,
            updated_by <> $2 AND updated_at < now() - interval '10 seconds' AS handover
     FROM documents WHERE id = $1`,
    [doc.id, userId],
  );
  // People typing together take turns many times a minute, so a new author alone is no reason for a copy.
  if (!recent || handover || removed > 40) await snapshot(q, doc);
  await writeSteps(q, userId, doc, edit, client);
  return edit;
}

export async function listVersions(userId: string, id: string) {
  await access(query, userId, id, "editor");
  return query<Version>(
    `SELECT v.id, v.content, v.edited_at, u.name AS edited_by_name
     FROM document_versions v JOIN users u ON u.id = v.edited_by
     WHERE v.document_id = $1 ORDER BY v.created_at DESC`,
    [id],
  );
}

export const saveVersion = (userId: string, id: string) =>
  tx(async (q) => {
    await snapshot(q, await access(q, userId, id, "editor", true));
    return {};
  });

export const restoreVersion = (userId: string, id: string, versionId: unknown) =>
  tx(async (q) => {
    const doc = await access(q, userId, id, "editor", true);
    const [version] =
      typeof versionId === "string" && UUID.test(versionId)
        ? await q<{ content: JSONContent }>(
            "SELECT content FROM document_versions WHERE id = $1 AND document_id = $2",
            [versionId, id],
          )
        : [];
    if (!version) throw new HttpError(404, "That version no longer exists.");
    await snapshot(q, doc); // so a restore can itself be undone
    await writeSteps(q, userId, doc, applySteps(doc.content, [replaceAll(doc.content, version.content)]), "");
    return {};
  });

export async function listShares(userId: string, id: string) {
  await access(query, userId, id, "owner");
  return query<Share>(
    `SELECT s.user_id, s.role, u.name, u.email FROM shares s JOIN users u ON u.id = s.user_id
     WHERE s.document_id = $1 ORDER BY u.name`,
    [id],
  );
}

export async function shareDocument(userId: string, id: string, email: unknown, role: unknown) {
  if (role !== "viewer" && role !== "editor") throw new HttpError(400, "Choose view or edit access.");
  if (typeof email !== "string" || !email.trim()) throw new HttpError(400, "Enter an email address.");
  await access(query, userId, id, "owner");
  const [target] = await query<{ id: string }>("SELECT id FROM users WHERE email = $1", [email.trim().toLowerCase()]);
  if (!target) throw new HttpError(404, "No account uses that email. Ask them to sign up first.");
  if (target.id === userId) throw new HttpError(400, "You already own this document.");
  await query(
    `INSERT INTO shares (document_id, user_id, role) VALUES ($1, $2, $3)
     ON CONFLICT (document_id, user_id) DO UPDATE SET role = excluded.role`,
    [id, target.id, role],
  );
  return listShares(userId, id);
}

export async function unshareDocument(userId: string, id: string, targetId: unknown) {
  await access(query, userId, id, "owner");
  if (typeof targetId !== "string" || !UUID.test(targetId)) throw new HttpError(400, "Unknown user.");
  await query("DELETE FROM shares WHERE document_id = $1 AND user_id = $2", [id, targetId]);
  return listShares(userId, id);
}
