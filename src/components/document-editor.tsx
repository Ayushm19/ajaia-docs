"use client";

import type { JSONContent } from "@tiptap/core";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, ApiError, messageOf } from "@/lib/api";
import type { DocumentDetail } from "@/lib/documents";
import { extensions } from "@/lib/extensions";
import { HistoryDialog } from "./history-dialog";
import { BackIcon, ExportIcon, HistoryIcon, ShareIcon } from "./icons";
import { Avatar } from "./person";
import StatusMark, { type StatusMarkStatus } from "./react-bits/StatusMark";
import { ShareDialog } from "./share-dialog";
import { Toolbar } from "./toolbar";

type Status = "saved" | "saving" | "retrying" | "conflict" | "blocked";
const STATUS: Record<Status, [mark: StatusMarkStatus, label: string]> = {
  saved: ["done", "Saved"],
  saving: ["running", "Saving"],
  retrying: ["running", "Not saved, retrying"],
  conflict: ["failed", "Not saved"],
  blocked: ["failed", "Not saved"],
};

function WordCount({ editor }: { editor: Editor }) {
  // ponytail: counts the whole text on each change; debounce if very long documents feel slow
  const words = useEditorState({
    editor,
    selector: ({ editor: e }) => e.getText({ blockSeparator: "\n" }).match(/\S+/g)?.length ?? 0,
  });
  return (
    <p className="word-count">
      {words} {words === 1 ? "word" : "words"}
    </p>
  );
}

export function DocumentEditor({ doc }: { doc: DocumentDetail }) {
  const router = useRouter();
  const path = `/documents/${doc.id}`;
  const canEdit = doc.role !== "viewer";
  const [status, setStatusState] = useState<Status>("saved");
  const [error, setError] = useState("");
  const [title, setTitle] = useState(doc.title);
  const [dialog, setDialog] = useState<"share" | "history">();

  // Save state lives in refs because timers and in-flight requests need the current value, not a render's.
  const save = useRef({
    version: doc.version,
    title: doc.title,
    dirty: false,
    status: "saved" as Status,
    timer: undefined as ReturnType<typeof setTimeout> | undefined,
    running: undefined as Promise<void> | undefined,
  }).current;
  const setStatus = (next: Status) => {
    save.status = next;
    setStatusState(next);
  };
  const stopped = () => save.status === "conflict" || save.status === "blocked";

  const editor = useEditor({
    extensions,
    content: doc.content,
    editable: canEdit,
    immediatelyRender: false,
    editorProps: { attributes: { "aria-label": "Document text", role: "textbox", "aria-multiline": "true" } },
    onUpdate: () => {
      save.dirty = true;
      if (stopped()) return;
      setStatus("saving");
      schedule(700);
    },
  });

  function schedule(delay: number) {
    clearTimeout(save.timer);
    save.timer = setTimeout(flush, delay);
  }

  /** Saves pending edits, one request at a time. Resolves true once nothing is left unsaved. */
  async function flush(): Promise<boolean> {
    clearTimeout(save.timer);
    while (save.running) await save.running;
    if (!editor || !save.dirty) return true;
    if (stopped()) return false;
    save.dirty = false;
    save.running = api<{ version: number }>("PATCH", path, { content: editor.getJSON(), version: save.version })
      .then(({ version }) => {
        save.version = version;
        setError("");
        if (!save.dirty) setStatus("saved");
      })
      .catch((err) => {
        save.dirty = true;
        const code = err instanceof ApiError ? err.status : 0;
        setError(messageOf(err));
        if (code === 409) setStatus("conflict");
        else if (code >= 400 && code < 500) setStatus("blocked");
        else {
          setStatus("retrying");
          schedule(4000);
        }
      })
      .finally(() => {
        save.running = undefined;
      });
    await save.running;
    return !save.dirty;
  }

  function show(content: JSONContent, version: number) {
    editor?.commands.setContent(content, { emitUpdate: false });
    save.version = version;
    save.dirty = false;
    setError("");
    setStatus("saved");
  }

  /** Picks up other people's changes, never over unsaved local ones unless asked to. */
  async function loadLatest(discardMine = false) {
    try {
      const latest = await api<DocumentDetail>("GET", path);
      if (!discardMine && (save.dirty || save.running || save.version >= latest.version)) return;
      show(latest.content, latest.version);
      save.title = latest.title;
      setTitle(latest.title);
    } catch (err) {
      setError(messageOf(err));
    }
  }

  async function keepMineAsCopy() {
    try {
      const copy = await api<{ id: string }>("POST", "/documents", {
        title: `${title.slice(0, 180)} (my copy)`,
        content: editor!.getJSON(),
      });
      save.dirty = false;
      router.push(`/d/${copy.id}`);
    } catch (err) {
      setError(messageOf(err));
    }
  }

  async function rename() {
    if (title === save.title) return;
    try {
      const saved = await api<{ title: string }>("PATCH", path, { title });
      save.title = saved.title;
      setTitle(saved.title);
      setError("");
    } catch (err) {
      setError(messageOf(err));
      setTitle(save.title);
    }
  }

  async function exportMarkdown() {
    if (await flush()) window.location.assign(`/api${path}/export`);
  }

  const latest = useRef({ flush, loadLatest });
  latest.current = { flush, loadLatest };
  useEffect(() => {
    const onFocus = () => latest.current.loadLatest();
    const onLeave = (event: BeforeUnloadEvent) => {
      if (save.dirty || save.running) event.preventDefault();
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("beforeunload", onLeave);
      latest.current.flush();
    };
  }, []);

  return (
    <>
      <header className="topbar">
        <Link
          className="button quiet back"
          href="/"
          onClick={async (event) => {
            if (!save.dirty && !save.running) return;
            event.preventDefault();
            if (await flush()) router.push("/");
          }}
        >
          <BackIcon /> <span className="label">Documents</span>
        </Link>
        <input
          className="title"
          aria-label="Document title"
          value={title}
          maxLength={200}
          readOnly={!canEdit}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={rename}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
        {canEdit && (
          <StatusMark
            className="save-status"
            status={STATUS[status][0]}
            label={STATUS[status][1]}
            size={18}
            color="#555b78"
            doneColor="#0d7355"
            errorColor="#c4273b"
            strike={false}
          />
        )}
        <span className="spacer" />
        {doc.role !== "owner" && (
          <span className="who">
            <Avatar name={doc.owner_name} /> <span className="label">{doc.owner_name}’s document</span> <em className="badge">{canEdit ? "Can edit" : "View only"}</em>
          </span>
        )}
        {canEdit && (
          <button className="quiet" onClick={async () => (await flush()) && setDialog("history")}>
            <HistoryIcon /> <span className="label">History</span>
          </button>
        )}
        <button className="quiet" onClick={exportMarkdown} title="Download as Markdown">
          <ExportIcon /> <span className="label">Export</span>
        </button>
        {doc.role === "owner" && (
          <button className="primary" onClick={() => setDialog("share")}>
            <ShareIcon /> Share
          </button>
        )}
      </header>
      {canEdit && editor && <Toolbar editor={editor} />}
      {error && (
        <div className="error bar" role="alert">
          <span>{error}</span>
          {status === "conflict" && <button onClick={() => loadLatest(true)}>Discard mine, load theirs</button>}
          {(status === "conflict" || status === "blocked") && (
            <button onClick={keepMineAsCopy}>Keep mine as a new document</button>
          )}
        </div>
      )}
      <main className="page">
        <EditorContent editor={editor} />
        {editor && <WordCount editor={editor} />}
      </main>
      {dialog === "share" && <ShareDialog id={doc.id} onClose={() => setDialog(undefined)} />}
      {dialog === "history" && (
        <HistoryDialog
          id={doc.id}
          onClose={() => setDialog(undefined)}
          onRestored={({ content, version }) => {
            show(content, version);
            setDialog(undefined);
          }}
        />
      )}
    </>
  );
}
