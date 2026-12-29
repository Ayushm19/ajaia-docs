import { getSchema } from "@tiptap/core";
import { history, undo } from "@tiptap/pm/history";
import { EditorState } from "@tiptap/pm/state";
import { collab, getVersion, sendableSteps } from "prosemirror-collab";
import { beforeEach, expect, test } from "vitest";
import { signUp } from "@/lib/auth";
import * as docs from "@/lib/documents";
import { extensions } from "@/lib/extensions";
import { follow } from "@/lib/follow";
import { sync, type LiveReply } from "@/lib/live";

const schema = getSchema(extensions);
const text = (value: string) => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: value }] }],
});
const status = (code: number) => expect.objectContaining({ status: code });

/** An open editor without the screen: it types, and exchanges edits exactly as the real one does. */
async function open(user: string, id: string) {
  const doc = await docs.getDocument(user, id);
  const client = crypto.randomUUID();
  let state = EditorState.create({
    doc: schema.nodeFromJSON(doc.content),
    plugins: [history(), collab({ version: doc.version, clientID: client })],
  });
  const ask = (extra = {}) => {
    const steps = sendableSteps(state)?.steps.map((step) => step.toJSON());
    return sync(user, id, { client, version: getVersion(state), steps, ...extra }) as Promise<LiveReply>;
  };
  const take = (asked: number, reply: LiveReply) => {
    const tr = follow(state, asked, reply.steps, client);
    if (tr) state = state.apply(tr);
  };
  return {
    client,
    ask,
    take,
    type: (at: number, value: string) => (state = state.apply(state.tr.insertText(value, at))),
    undo: () => undo(state, (tr) => (state = state.apply(tr))),
    version: () => getVersion(state),
    text: () => state.doc.textContent,
    /** Sends until everything is accepted, then picks up the rest. */
    async settle() {
      do {
        const asked = getVersion(state);
        take(asked, await ask());
      } while (sendableSteps(state));
    },
  };
}

let alice: string, bob: string, carol: string, id: string, round = 0;
beforeEach(async () => {
  round++;
  [alice, bob, carol] = (
    await Promise.all(
      ["Alice", "Bob", "Carol"].map((name) =>
        signUp({ name, email: `${name}${round}@live.test`.toLowerCase(), password: "long enough" }),
      ),
    )
  ).map((user) => user.id);
  ({ id } = await docs.createDocument(alice, "Live", text("middle")));
  await docs.shareDocument(alice, id, `bob${round}@live.test`, "editor");
  await docs.shareDocument(alice, id, `carol${round}@live.test`, "viewer");
});

test("two people typing at the same moment both keep every letter", async () => {
  const a = await open(alice, id);
  const b = await open(bob, id);
  for (let i = 0; i < 12; i++) {
    a.type(1 + i, "abcdefghijkl"[i]); // at the start
    b.type(b.text().length + 1, "012345678901"[i]); // at the end
    await Promise.all([a.settle(), b.settle()]);
  }
  await a.settle();
  await b.settle();
  expect(a.text()).toBe("abcdefghijklmiddle012345678901");
  expect(b.text()).toBe(a.text());
  expect((await docs.getDocument(alice, id)).content).toEqual(text(a.text()));
  // taking turns this fast must not fill the history with near-identical versions
  expect(await docs.listVersions(alice, id)).toHaveLength(1);
});

test("edits on an old version are not saved until they are moved on top of the new one", async () => {
  const a = await open(alice, id);
  const b = await open(bob, id);
  a.type(1, "Alice ");
  b.type(1, "Bob ");
  await b.settle();
  const reply = await a.ask();
  expect(reply.steps).toMatchObject([{ mine: false }]);
  expect((await docs.getDocument(alice, id)).content).toEqual(text("Bob middle"));
  a.take(1, reply);
  await a.settle();
  expect((await docs.getDocument(alice, id)).content.content![0].content![0].text).toHaveLength("Alice Bob middle".length);
});

test("an edit sent twice because the reply was lost is saved once", async () => {
  const a = await open(alice, id);
  a.type(1, "once ");
  await a.ask(); // saved, but the reply never arrives
  a.type(6, "more ");
  await a.settle();
  expect(a.text()).toBe("once more middle");
  expect((await docs.getDocument(alice, id)).content).toEqual(text("once more middle"));
});

test("the same reply arriving twice changes nothing", async () => {
  const a = await open(alice, id);
  const b = await open(bob, id);
  b.type(1, "Bob ");
  await b.settle();
  const reply = await a.ask();
  a.take(1, reply);
  a.take(1, reply);
  expect(a.text()).toBe("Bob middle");
});

test("undo takes back your own typing, never someone else's", async () => {
  const a = await open(alice, id);
  const b = await open(bob, id);
  a.type(1, "Alice ");
  await a.settle();
  await b.settle();
  b.type(b.text().length + 1, " Bob");
  await b.settle();
  await a.settle();
  a.undo();
  a.undo();
  await a.settle();
  expect(a.text()).toBe("middle Bob");
});

test("everyone sees who is here, who is typing and where", async () => {
  const a = await open(alice, id);
  const b = await open(bob, id);
  const c = await open(carol, id);
  await c.ask({ caret: 3 });
  expect((await b.ask({ caret: 7 })).people).toEqual([{ client: c.client, name: "Carol", caret: null, typing: false }]);
  a.type(1, "Hi ");
  const reply = await a.ask({ caret: 4 });
  // Bob's place moved along with the text, and a viewer has no place
  expect(reply.people).toEqual([
    { client: b.client, name: "Bob", caret: 10, typing: false },
    { client: c.client, name: "Carol", caret: null, typing: false },
  ]);
  expect((await c.ask()).people[0]).toEqual({ client: a.client, name: "Alice", caret: 4, typing: true });
  await a.ask({ leave: true });
  expect((await c.ask()).people.map((p) => p.name)).toEqual(["Bob"]);
});

test("a waiting request is answered as soon as someone types", async () => {
  const a = await open(alice, id);
  const b = await open(bob, id);
  await a.ask();
  const { known } = await b.ask();
  const started = Date.now();
  const waiting = b.ask({ known });
  setTimeout(() => (a.type(1, "x"), a.ask()), 300);
  expect((await waiting).steps).toHaveLength(1);
  expect(Date.now() - started).toBeGreaterThan(250);
  expect(Date.now() - started).toBeLessThan(2000);
});

test("restoring a version reaches editors that are open", async () => {
  const b = await open(bob, id);
  await docs.saveVersion(alice, id);
  b.type(1, "changed ");
  await b.settle();
  const old = (await docs.listVersions(alice, id)).at(-1)!;
  await docs.restoreVersion(alice, id, old.id);
  await b.settle();
  expect(b.text()).toBe("middle");
});

test("bad edits, viewers' edits and other people's names are refused", async () => {
  const c = await open(carol, id);
  c.type(1, "sneaky ");
  await expect(c.ask()).rejects.toEqual(status(403));
  const send = (input: object) => sync(alice, id, { client: "client-1", version: 1, ...input });
  for (const bad of [
    { steps: [{ stepType: "replace", from: 0, to: 9999 }] },
    { steps: [{ stepType: "replace", from: 1, to: 1, slice: { content: [{ type: "script" }] } }] },
    { steps: [null] },
    { steps: "x" },
    { version: "1" },
    { caret: -1 },
    { client: "a b" },
  ]) {
    await expect(send(bad)).rejects.toEqual(status(400));
  }
  await expect(send({ version: 999 })).rejects.toEqual(status(409));
  // copying Alice's editor id does not make Bob's edits hers
  const b = await open(bob, id);
  b.type(1, "x");
  await b.ask({ client: "client-1" });
  expect((await send({})) as LiveReply).toMatchObject({ steps: [{ mine: false }] });
});
