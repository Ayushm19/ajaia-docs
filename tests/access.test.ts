import { beforeAll, expect, test } from "vitest";
import { logIn, logInWithGoogle, signUp } from "@/lib/auth";
import { DEMO_PASSWORD } from "@/lib/demo";
import * as docs from "@/lib/documents";

const text = (value: string) => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: value }] }],
});
const status = (code: number) => expect.objectContaining({ status: code });
const account = (name: string) => signUp({ name, email: `${name}@example.com`, password: "long enough" });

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
    () => docs.saveContent(stranger, id, text("x"), 1),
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
    () => docs.saveContent(viewer, id, text("x"), version),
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

test("a save based on an old version is refused instead of overwriting", async () => {
  const { version } = await docs.getDocument(owner, id);
  await docs.saveContent(editor, id, text("editor was first"), version);
  await expect(docs.saveContent(owner, id, text("owner was second"), version)).rejects.toEqual(status(409));
  expect((await docs.getDocument(owner, id)).content).toEqual(text("editor was first"));
});

test("two simultaneous saves cannot both win", async () => {
  const { version } = await docs.getDocument(owner, id);
  const results = await Promise.allSettled([
    docs.saveContent(owner, id, text("a"), version),
    docs.saveContent(editor, id, text("b"), version),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
});

test("a version can be restored, and the restore undone", async () => {
  const { id: doc } = await docs.createDocument(owner, "History", text("old"));
  await docs.saveVersion(owner, doc);
  await docs.saveContent(owner, doc, text("new"), 1);
  const [old] = await docs.listVersions(owner, doc);
  expect((await docs.restoreVersion(owner, doc, old.id)).content).toEqual(text("old"));
  expect((await docs.getDocument(owner, doc)).content).toEqual(text("old"));
  expect((await docs.listVersions(owner, doc))[0].content).toEqual(text("new"));
  // a version id from another document must not work
  await expect(docs.restoreVersion(owner, id, old.id)).rejects.toEqual(status(404));
});

test("one person's work stays in history when another overwrites it moments later", async () => {
  const { id: doc } = await docs.createDocument(owner, "Handover", text("draft"));
  await docs.shareDocument(owner, doc, "editor@example.com", "editor");
  await docs.saveContent(owner, doc, text("owner's work"), 1);
  await docs.saveContent(editor, doc, text("replaced"), 2);
  expect((await docs.listVersions(owner, doc))[0]).toMatchObject({
    content: text("owner's work"),
    edited_by_name: "owner",
  });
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
