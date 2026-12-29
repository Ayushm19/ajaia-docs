"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect, useState } from "react";
import { api, messageOf } from "@/lib/api";
import type { Version } from "@/lib/documents";
import { extensions } from "@/lib/extensions";
import { Modal } from "./modal";
import { Avatar } from "./person";

type Props = {
  id: string;
  onRestored: () => Promise<void>;
  onClose: () => void;
};

export function HistoryDialog({ id, onRestored, onClose }: Props) {
  const [versions, setVersions] = useState<Version[]>();
  const [selected, setSelected] = useState<Version>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const preview = useEditor({ extensions, editable: false, immediatelyRender: false });
  const path = `/documents/${id}/versions`;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(messageOf(err));
    }
    setBusy(false);
  }
  const load = async () => {
    const list = await api<Version[]>("GET", path);
    setVersions(list);
    setSelected(list[0]);
  };
  useEffect(() => {
    run(load);
  }, []);
  useEffect(() => {
    if (preview && selected) preview.commands.setContent(selected.content);
  }, [preview, selected]);

  return (
    <Modal title="Version history" wide onClose={onClose}>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="history">
        <nav aria-label="Versions">
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api("POST", path, {});
                await load();
              })
            }
          >
            Save current version
          </button>
          {versions?.length === 0 && <p className="empty">No versions yet. One is saved automatically as you edit.</p>}
          <ul>
            {versions?.map((version) => (
              <li key={version.id}>
                <button aria-pressed={version === selected} onClick={() => setSelected(version)}>
                  <Avatar name={version.edited_by_name} size={28} />
                  <strong>{new Date(version.edited_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</strong>
                  <span>{version.edited_by_name}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
        {selected && (
          <div className="preview">
            <button
              className="primary"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api("POST", path, { restore: selected.id });
                  await onRestored();
                })
              }
            >
              Restore this version
            </button>
            <EditorContent editor={preview} />
          </div>
        )}
      </div>
    </Modal>
  );
}
