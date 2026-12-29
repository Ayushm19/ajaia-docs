"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, messageOf } from "@/lib/api";
import type { DocumentSummary } from "@/lib/documents";
import { MAX_UPLOAD_BYTES, UPLOAD_ACCEPT } from "@/lib/upload-limits";

function ago(date: string) {
  const minutes = Math.round((Date.now() - new Date(date).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.round(minutes / 60)} h ago`;
  return new Date(date).toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "UTC" });
}

type Props = { user: { name: string; email: string }; documents: DocumentSummary[] };

export function Dashboard({ user, documents }: Props) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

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
      if (!confirm(`Delete “${doc.title}” for everyone? This can’t be undone.`)) return;
      await api("DELETE", `/documents/${doc.id}`);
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
      <header className="topbar">
        <span className="brand">Ajaia Docs</span>
        <span className="spacer" />
        <span className="who" title={user.email}>
          {user.name}
        </span>
        <button onClick={logout}>Log out</button>
      </header>
      <main className="dashboard">
        <div className="actions">
          <button className="primary" onClick={create} disabled={!!busy}>
            New document
          </button>
          <button onClick={() => fileInput.current?.click()} disabled={!!busy}>
            {busy === "import" ? "Importing…" : "Import a file"}
          </button>
          <p>
            Imports .docx, .md or .txt files up to 4 MB as a new document. Images are left out and tables become plain
            text.
          </p>
          <input
            ref={fileInput}
            type="file"
            accept={UPLOAD_ACCEPT}
            aria-label="File to import"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) importFile(file);
            }}
          />
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <section>
          <h2>My documents</h2>
          {owned.length === 0 && <p className="empty">Nothing here yet. Create a document or import a file.</p>}
          <ul className="doclist">
            {owned.map((doc) => (
              <li key={doc.id}>
                <Link href={`/d/${doc.id}`}>
                  <strong>{doc.title}</strong>
                  <span>
                    {doc.share_count
                      ? `Shared with ${doc.share_count} ${doc.share_count === 1 ? "person" : "people"}`
                      : "Private"}
                  </span>
                  <time suppressHydrationWarning>{ago(doc.updated_at)}</time>
                </Link>
                <button className="quiet" onClick={() => remove(doc)} disabled={!!busy} aria-label={`Delete ${doc.title}`}>
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2>Shared with me</h2>
          {shared.length === 0 && <p className="empty">Documents other people share with you appear here.</p>}
          <ul className="doclist shared">
            {shared.map((doc) => (
              <li key={doc.id}>
                <Link href={`/d/${doc.id}`}>
                  <strong>{doc.title}</strong>
                  <span>
                    Owned by {doc.owner_name} <em className="badge">{doc.role === "editor" ? "Can edit" : "View only"}</em>
                  </span>
                  <time suppressHydrationWarning>{ago(doc.updated_at)}</time>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}
