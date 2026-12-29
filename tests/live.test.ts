import { getSchema } from "@tiptap/core";
import { history, undo } from "@tiptap/pm/history";
import { EditorState, TextSelection } from "@tiptap/pm/state";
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
  const take = (asked: number, reply: LiveReply) =>
    follow(state, asked, reply.steps, client, (tr) => (state = state.apply(tr)));
  return {
    client,
    ask,
    take,
    type: (at: number, value: string) => (state = state.apply(state.tr.insertText(value, at))),
    undo: () => undo(state, (tr) => (state = state.apply(tr))),
    version: () => getVersion(state),
    text: () => state.doc.textContent,
    json: () => state.doc.toJSON(),
    /** Any edit at all: types, deletes, splits a paragraph or makes something bold. */
    scribble(random: (below: number) => number) {
      const size = state.doc.content.size;
      const near = (at: number) => TextSelection.near(state.doc.resolve(at)).from;
      const [from, to] = [near(random(size)), near(random(size))].sort((a, b) => a - b);
      const what = random(6);
      const tr = state.tr;
      if (what < 3) tr.insertText(String.fromCharCode(97 + random(26)), from);
      else if (what === 3) tr.delete(from, Math.min(to, from + 8));
      else if (what === 4) tr.split(from);
      else tr.addMark(from, to, schema.marks.bold.create());
      state = state.apply(tr);
    },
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

test("a late edit is moved on top of what others did, in one go", async () => {
  const a = await open(alice, id);
  const b = await open(bob, id);
  a.type(7, "!");
  b.type(1, "Bob ");
  await b.settle();
  const reply = await a.ask({ caret: 8 });
  expect(reply.steps.map((step) => step.mine)).toEqual([false, true]);
  expect((await docs.getDocument(alice, id)).content).toEqual(text("Bob middle!"));
  expect((await b.ask()).people[0]).toMatchObject({ name: "Alice", caret: 12 });
  a.take(1, reply);
  expect(a.text()).toBe("Bob middle!");
});

test("whatever three people do, in whatever order replies arrive, they end with the same document", async () => {
  await docs.shareDocument(alice, id, `carol${round}@live.test`, "editor");
  let seed = 44444;
  const random = (below: number) => ((seed = (seed * 48271) % 2147483647), seed % below);
  const everyone = await Promise.all([alice, bob, carol].map((user) => open(user, id)));
  let late: (() => void)[] = [];
  for (let i = 0; i < 250; i++) {
    const person = everyone[random(3)];
    for (let n = random(4); n > 0; n--) person.scribble(random);
    const asked = person.version();
    const reply = await person.ask();
    if (random(3)) person.take(asked, reply);
    else if (random(2)) late.push(() => person.take(asked, reply)); // arrives after newer ones; the rest never arrive
    if (!random(5)) late = (late.forEach((arrive) => arrive()), []);
  }
  for (let i = 0; i < 2; i++) for (const person of everyone) await person.settle();
  const saved = (await docs.getDocument(alice, id)).content;
  for (const person of everyone) expect(person.json()).toEqual(saved);
  expect(everyone[0].version()).toBeGreaterThan(200);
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
