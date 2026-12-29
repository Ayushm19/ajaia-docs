"use client";

import { EditorContent, useEditorState, type Editor } from "@tiptap/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { messageOf } from "@/lib/api";
import type { DocumentDetail } from "@/lib/documents";
import { HistoryDialog } from "./history-dialog";
import { BackIcon, ExportIcon, HistoryIcon, ShareIcon } from "./icons";
import { Presence } from "./presence";
import StatusMark, { type StatusMarkStatus } from "./react-bits/StatusMark";
import { ShareDialog } from "./share-dialog";
import { Toolbar } from "./toolbar";
import { useLiveDocument, type Status } from "./use-live-document";

const STATUS: Record<Status, [mark: StatusMarkStatus, label: string]> = {
  saved: ["done", "Saved"],
  saving: ["running", "Saving"],
  retrying: ["running", "Not saved, retrying"],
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
  const [dialog, setDialog] = useState<"share" | "history">();
  const live = useLiveDocument(doc);
  const { editor, canEdit, status, error, title, flush } = live;

  async function keepMineAsCopy() {
    try {
      router.push(`/d/${await live.keepAsCopy()}`);
    } catch (err) {
      live.setError(messageOf(err));
    }
  }

  async function exportMarkdown() {
    if (await flush()) window.location.assign(`/api/documents/${doc.id}/export`);
  }

  return (
    <>
      <header className="topbar">
        <Link
          className="button quiet back"
          href="/"
          onClick={async (event) => {
            if (!live.unsent()) return;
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
          onChange={(e) => live.setTitle(e.target.value)}
          onBlur={live.rename}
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
        <Presence people={live.people} />
        {doc.role !== "owner" && (
          <span className="who">
            <span className="label">{doc.owner_name}’s document</span> <em className="badge">{canEdit ? "Can edit" : "View only"}</em>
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
          {status === "blocked" && (
            <>
              <button onClick={live.reload}>Discard mine, load the latest</button>
              <button onClick={keepMineAsCopy}>Keep mine as a new document</button>
            </>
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
          onRestored={async () => {
            await live.refresh();
            setDialog(undefined);
          }}
        />
      )}
    </>
  );
}
