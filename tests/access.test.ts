import { beforeAll, expect, test } from "vitest";
import { logIn, logInWithGoogle, signUp } from "@/lib/auth";
import { DEMO_PASSWORD } from "@/lib/demo";
import { replaceAll } from "@/lib/content";
import * as docs from "@/lib/documents";
import { sync } from "@/lib/live";

const text = (value: string) => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: value }] }],
});
const status = (code: number) => expect.objectContaining({ status: code });
const account = (name: string) => signUp({ name, email: `${name}@example.com`, password: "long enough" });

/** Replaces the whole text, as an editor that last saw `version` would. */
async function save(user: string, doc: string, value: string, version: number) {
  const { content } = await docs.getDocument(user, doc);
  return sync(user, doc, { client: "test-client", version, steps: [replaceAll(content, text(value))] });
}

let owner: string, editor: string, viewer: string, stranger: string, id: string;

beforeAll(async () => {
  [owner, editor, viewer, stranger] = (await Promise.all(["owner", "editor", "viewer", "stranger"].map(account))).map(
    (u) => u.id,
  );
  ({ id } = await docs.createDocument(owner, "Plan", text("first")));
  await docs.shareDocument(owner, id, " Editor@Example.com ", "editor");
  await docs.shareDocument(owner, id, "viewer@example.com", "viewer");
});

test("each person sees the document with the right role", async () => {
  expect((await docs.getDocument(owner, id)).role).toBe("owner");
  expect((await docs.getDocument(editor, id)).role).toBe("editor");
  expect((await docs.listDocuments(viewer)).map((d) => [d.title, d.role, d.owner_name])).toEqual([
    ["Plan", "viewer", "owner"],
  ]);
  expect(await docs.listDocuments(stranger)).toEqual([]);
  // thumbnails show the first lines, in the right style
  const [welcome] = await docs.listDocuments((await logIn({ email: "bob@demo.test", password: DEMO_PASSWORD }, "ip0")).id);
  expect(welcome.excerpt[0]).toEqual({ kind: "heading", text: "Welcome to Ajaia Docs" });
  expect(welcome.excerpt.at(-1)).toMatchObject({ kind: "number" });
});

test("a stranger cannot tell that the document exists", async () => {
  for (const attempt of [
    () => docs.getDocument(stranger, id),
    () => sync(stranger, id, { client: "test-client", version: 1 }),
    () => sync(stranger, id, { client: "test-client", version: 1, steps: [replaceAll(text("first"), text("x"))] }),
    () => sync(stranger, id, { client: "test-client", leave: true }),
    () => docs.renameDocument(stranger, id, "x"),
    () => docs.deleteDocument(stranger, id),
    () => docs.listShares(stranger, id),
    () => docs.listVersions(stranger, id),
    () => docs.getDocument(owner, "not-a-uuid"),
  ]) {
    await expect(attempt()).rejects.toEqual(status(404));
  }
});

test("a viewer can only read", async () => {
  const { version } = await docs.getDocument(viewer, id);
  for (const attempt of [
    () => save(viewer, id, "x", version),
    () => docs.renameDocument(viewer, id, "x"),
    () => docs.listVersions(viewer, id),
    () => docs.saveVersion(viewer, id),
    () => docs.restoreVersion(viewer, id, id),
  ]) {
    await expect(attempt()).rejects.toEqual(status(403));
  }
});

test("an editor can edit but not share, unshare or delete", async () => {
  await docs.renameDocument(editor, id, "Plan B");
  expect((await docs.getDocument(owner, id)).title).toBe("Plan B");
  for (const attempt of [
    () => docs.shareDocument(editor, id, "stranger@example.com", "editor"),
    () => docs.unshareDocument(editor, id, viewer),
    () => docs.deleteDocument(editor, id),
  ]) {
    await expect(attempt()).rejects.toEqual(status(403));
  }
});

test("a version can be restored, and the restore undone", async () => {
  const { id: doc } = await docs.createDocument(owner, "History", text("old"));
  await docs.saveVersion(owner, doc);
  await save(owner, doc, "new", 1);
  const [old] = await docs.listVersions(owner, doc);
  await docs.restoreVersion(owner, doc, old.id);
  expect((await docs.getDocument(owner, doc)).content).toEqual(text("old"));
  expect((await docs.listVersions(owner, doc))[0].content).toEqual(text("new"));
  // a version id from another document must not work
  await expect(docs.restoreVersion(owner, id, old.id)).rejects.toEqual(status(404));
});

test("one person's work stays in history when another overwrites it moments later", async () => {
  const work = "The owner wrote this whole sentence just a moment ago.";
  const { id: doc } = await docs.createDocument(owner, "Handover", text("draft"));
  await docs.shareDocument(owner, doc, "editor@example.com", "editor");
  await save(owner, doc, work, 1);
  await save(editor, doc, "replaced", 2);
  expect((await docs.listVersions(owner, doc))[0]).toMatchObject({ content: text(work), edited_by_name: "owner" });
});

test("access can be changed and removed", async () => {
  await docs.shareDocument(owner, id, "editor@example.com", "viewer");
  expect((await docs.getDocument(editor, id)).role).toBe("viewer");
  await docs.unshareDocument(owner, id, editor);
  await expect(docs.getDocument(editor, id)).rejects.toEqual(status(404));
});

test("bad input is refused", async () => {
  await expect(docs.shareDocument(owner, id, "nobody@example.com", "viewer")).rejects.toEqual(status(404));
  await expect(docs.shareDocument(owner, id, "owner@example.com", "viewer")).rejects.toEqual(status(400));
  await expect(docs.shareDocument(owner, id, "viewer@example.com", "owner")).rejects.toEqual(status(400));
  await expect(docs.createDocument(owner, "x", { type: "doc", content: [{ type: "script" }] })).rejects.toEqual(
    status(400),
  );
  await expect(docs.createDocument(owner, "x".repeat(201))).rejects.toEqual(status(400));
});

test("login accepts the right password, refuses the wrong one, and slows guessing", async () => {
  expect((await logIn({ email: "ALICE@demo.test", password: DEMO_PASSWORD }, "ip1")).name).toBe("Alice Owner");
  for (let i = 0; i < 10; i++) {
    await expect(logIn({ email: "alice@demo.test", password: "wrong" }, "ip2")).rejects.toEqual(status(401));
  }
  await expect(logIn({ email: "alice@demo.test", password: DEMO_PASSWORD }, "ip2")).rejects.toEqual(status(429));
  await expect(account("owner")).rejects.toEqual(status(409));
});

test("Google sign-in never takes over an existing password account", async () => {
  const profile = { sub: "g-1", email: "new@gmail.com", name: "New" };
  expect((await logInWithGoogle(profile)).id).toBe((await logInWithGoogle(profile)).id);
  await expect(logInWithGoogle({ sub: "g-2", email: "owner@example.com", name: "x" })).rejects.toEqual(status(409));
  await expect(logIn({ email: "new@gmail.com", password: "anything" }, "ip3")).rejects.toEqual(status(401));
});
