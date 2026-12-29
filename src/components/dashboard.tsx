"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, messageOf } from "@/lib/api";
import type { DocumentSummary } from "@/lib/documents";
import { MAX_UPLOAD_BYTES } from "@/lib/upload-limits";
import { DocumentCard } from "./document-card";
import { PlusIcon } from "./icons";
import { ImportFolder } from "./import-folder";
import { Modal } from "./modal";
import { Avatar, Brand } from "./person";

type Props = { user: { name: string; email: string }; documents: DocumentSummary[] };

export function Dashboard({ user, documents }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<DocumentSummary>();

  async function run(label: string, action: () => Promise<void>) {
    setBusy(label);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(messageOf(err));
    }
    setBusy("");
  }

  const open = ({ id }: { id: string }) => router.push(`/d/${id}`);
  const create = () => run("create", async () => open(await api("POST", "/documents", {})));
  const importFile = (file: File) =>
    run("import", async () => {
      if (file.size > MAX_UPLOAD_BYTES) throw new Error("Files must be 4 MB or smaller.");
      const form = new FormData();
      form.set("file", file);
      open(await api("POST", "/documents/import", form));
    });
  const remove = (doc: DocumentSummary) =>
    run("delete", async () => {
      await api("DELETE", `/documents/${doc.id}`).finally(() => setDeleting(undefined));
      router.refresh();
    });
  const logout = () =>
    run("logout", async () => {
      await api("POST", "/auth/logout");
      router.replace("/login");
      router.refresh();
    });

  const owned = documents.filter((d) => d.role === "owner");
  const shared = documents.filter((d) => d.role !== "owner");

  return (
    <>
      <header className="topbar home">
        <Brand />
        <span className="spacer" />
        <Avatar name={user.name} />
        <span className="who label" title={user.email}>
          {user.name}
        </span>
        <button className="quiet" onClick={logout}>
          Log out
        </button>
      </header>
      <main className="dashboard">
        <div className="desk-top">
          <div>
            <h1>Documents</h1>
            <button className="primary large" onClick={create} disabled={!!busy}>
              <PlusIcon /> {busy === "create" ? "Creating…" : "New document"}
            </button>
          </div>
          <ImportFolder busy={busy === "import"} onFile={importFile} />
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <section>
          <h2>
            My documents <span className="count">{owned.length}</span>
          </h2>
          {owned.length === 0 && <p className="empty">Nothing here yet. Start a new document or import a file.</p>}
          <ul className="cards">
            {owned.map((doc) => (
              <DocumentCard key={doc.id} doc={doc} onDelete={() => setDeleting(doc)} />
            ))}
          </ul>
        </section>

        <section>
          <h2>
            Shared with me <span className="count">{shared.length}</span>
          </h2>
          {shared.length === 0 && <p className="empty">When someone shares a document with you, it appears here.</p>}
          <ul className="cards">
            {shared.map((doc) => (
              <DocumentCard key={doc.id} doc={doc} />
            ))}
          </ul>
        </section>
      </main>

      {deleting && (
        <Modal title={`Delete “${deleting.title}”?`} onClose={() => setDeleting(undefined)}>
          <p>
            {deleting.share_count
              ? `You and ${deleting.share_count} other ${deleting.share_count === 1 ? "person" : "people"} will lose it, along with every saved version.`
              : "The document and every saved version will be gone."}{" "}
            This can’t be undone.
          </p>
          <div className="modal-actions">
            <button className="danger" disabled={!!busy} onClick={() => remove(deleting)}>
              {busy === "delete" ? "Deleting…" : "Delete document"}
            </button>
            <button onClick={() => setDeleting(undefined)}>Keep it</button>
          </div>
        </Modal>
      )}
    </>
  );
}
