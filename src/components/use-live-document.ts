import { Extension } from "@tiptap/core";
import type { Transaction } from "@tiptap/pm/state";
import { useEditor } from "@tiptap/react";
import { collab, getVersion, sendableSteps } from "prosemirror-collab";
import { useEffect, useRef, useState } from "react";
import { api, ApiError, messageOf } from "@/lib/api";
import { Carets, placeCarets } from "@/lib/carets";
import type { DocumentDetail } from "@/lib/documents";
import { extensions } from "@/lib/extensions";
import { follow } from "@/lib/follow";
import type { LiveReply, Person } from "@/lib/live";

export type Status = "saved" | "saving" | "retrying" | "blocked";
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** An editor that saves as you type and shows other people's typing as it happens. */
export function useLiveDocument(doc: DocumentDetail) {
  const path = `/documents/${doc.id}`;
  const canEdit = doc.role !== "viewer";
  const [status, setStatus] = useState<Status>("saved");
  const [error, setError] = useState("");
  const [title, setTitle] = useState(doc.title);
  const [people, setPeople] = useState<Person[]>([]);

  const [setup] = useState(() => {
    const client = crypto.randomUUID();
    const sharing = Extension.create({
      name: "sharing",
      addProseMirrorPlugins: () => [collab({ version: doc.version, clientID: client })],
    });
    return { client, extensions: [...extensions, Carets, sharing] };
  });
  const { client } = setup;

  // In a ref because timers and requests under way need the current value, not a render's.
  const live = useRef({
    title: doc.title,
    known: "",
    alone: true,
    /** The error on screen is about saving, so the next success clears it. */
    failed: false,
    /** The server refused something, so sending more is pointless. */
    stopped: false,
    /** The user chose to leave their unsent edits behind. */
    discarded: false,
    sending: undefined as Promise<boolean> | undefined,
    timer: undefined as ReturnType<typeof setTimeout> | undefined,
    settled: undefined as ReturnType<typeof setTimeout> | undefined,
  }).current;

  const editor = useEditor({
    extensions: setup.extensions,
    content: doc.content,
    editable: canEdit,
    immediatelyRender: false,
    editorProps: { attributes: { "aria-label": "Document text", role: "textbox", "aria-multiline": "true" } },
    onUpdate: () => {
      if (!unsent()) return;
      clearTimeout(live.settled);
      if (live.stopped) return setStatus("blocked");
      setStatus("saving");
      schedule(live.alone ? 600 : 100);
    },
    onSelectionUpdate: ({ transaction }) => {
      // Others see your caret move, but there is no need to report moves their own typing caused.
      if (canEdit && !live.alone && !live.stopped && transaction.getMeta("rebased") === undefined) schedule(100);
    },
  });

  const unsent = () => (editor && !live.discarded && sendableSteps(editor.state)?.steps) || undefined;

  /** Not restarted by further typing, so text leaves at a steady pace instead of waiting for a pause. */
  function schedule(delay: number) {
    live.timer ??= setTimeout(() => (unsent() ? flush() : exchange()), delay);
  }

  /** Sends unsent edits, one request at a time. Resolves true once nothing is left. */
  async function flush(): Promise<boolean> {
    clearTimeout(live.timer);
    live.timer = undefined;
    while (live.sending) await live.sending;
    while (unsent()) {
      if (live.stopped) return false;
      live.sending = exchange().finally(() => (live.sending = undefined));
      if (!(await live.sending)) return false;
    }
    return true;
  }

  /** Hands over unsent edits and takes in everyone else's. With `known`, the server answers once there is news. */
  async function exchange(known?: string): Promise<boolean> {
    if (known === undefined) {
      clearTimeout(live.timer);
      live.timer = undefined;
    }
    const { state } = editor!;
    const version = getVersion(state);
    const steps = known === undefined ? unsent()?.slice(0, 500).map((step) => step.toJSON()) : undefined;
    try {
      // While edits wait to be sent, the caret's position would not match the server's copy
      const caret = canEdit && (steps || !unsent()) ? state.selection.head : null;
      take(version, await api<LiveReply>("POST", `${path}/live`, { client, version, steps, caret, known }));
      if (live.failed) setError("");
      live.failed = false;
      if (!unsent()) {
        clearTimeout(live.settled);
        live.settled = setTimeout(() => setStatus("saved"), 400);
      }
      return true;
    } catch (err) {
      const refused = !(err instanceof ApiError) || (err.status >= 400 && err.status < 500);
      if (refused) {
        live.stopped = true;
        setPeople([]);
        editor!.view.dispatch(placeCarets(editor!.state, []));
      }
      if (unsent()) {
        setStatus(refused ? "blocked" : "retrying");
        if (!refused) schedule(4000);
      }
      if (refused || unsent()) {
        live.failed = true;
        setError(messageOf(err));
      }
      return false;
    }
  }

  function take(asked: number, reply: LiveReply) {
    if (!editor) return;
    // After leaving the page the editor is gone from the screen, but its last edits still need confirming
    const apply = (tr: Transaction) => {
      if (editor.isDestroyed) editor.view.updateState(editor.state.apply(tr));
      else editor.view.dispatch(tr);
      return editor.state;
    };
    const before = getVersion(editor.state);
    follow(editor.state, asked, reply.steps, client, apply);
    if (asked + reply.steps.length < getVersion(editor.state)) return; // a newer reply got here first

    live.alone = reply.people.length === 0;
    if (getVersion(editor.state) !== before || reply.known !== live.known) apply(placeCarets(editor.state, reply.people));
    if (reply.known === live.known) return;
    live.known = reply.known;
    setPeople(reply.people);
    const title = live.title;
    live.title = reply.title;
    setTitle((shown) => (shown === title ? reply.title : shown)); // not over a title being typed
  }

  async function rename() {
    if (title === live.title) return;
    try {
      const saved = await api<{ title: string }>("PATCH", path, { title });
      live.title = saved.title;
      setTitle(saved.title);
      setError("");
    } catch (err) {
      setError(messageOf(err));
      setTitle(live.title);
    }
  }

  /** Copies the text as it is here into a new document, and gives up on sending it to this one. */
  async function keepAsCopy() {
    const copy = await api<{ id: string }>("POST", "/documents", {
      title: `${title.slice(0, 180)} (my copy)`,
      content: editor!.getJSON(),
    });
    live.discarded = true;
    return copy.id;
  }

  function reload() {
    live.discarded = true;
    window.location.reload();
  }

  const latest = useRef({ exchange, flush, unsent });
  latest.current = { exchange, flush, unsent };
  useEffect(() => {
    if (!editor) return;
    let round = 0;
    async function listen() {
      const mine = ++round;
      while (mine === round && !live.stopped) {
        const { exchange, flush, unsent } = latest.current;
        const ok = await (live.alone && unsent() ? flush() : exchange(live.alone ? undefined : live.known));
        await sleep(!ok ? 4000 : live.alone ? 2000 : 30);
      }
    }
    async function leave() {
      round++;
      await latest.current.flush();
      const body = new Blob([JSON.stringify({ client, leave: true })], { type: "application/json" });
      navigator.sendBeacon(`/api${path}/live`, body);
    }
    const onVisibility = () => (document.hidden ? leave() : listen());
    const onUnload = (event: BeforeUnloadEvent) => {
      if (latest.current.unsent()) event.preventDefault();
    };
    if (!document.hidden) listen();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeunload", onUnload);
      leave();
    };
  }, [editor]);

  return { editor, canEdit, status, error, setError, title, setTitle, rename, people, flush, refresh: () => exchange(), unsent, keepAsCopy, reload };
}
