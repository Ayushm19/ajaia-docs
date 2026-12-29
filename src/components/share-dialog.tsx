"use client";

import { useEffect, useState, type FormEvent } from "react";
import { api, messageOf } from "@/lib/api";
import type { Share } from "@/lib/documents";
import { Modal } from "./modal";

export function ShareDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const [shares, setShares] = useState<Share[]>();
  const [error, setError] = useState("");
  const path = `/documents/${id}/shares`;

  async function update(method: string, body?: unknown) {
    setError("");
    try {
      setShares(await api<Share[]>(method, path, body));
      return true;
    } catch (err) {
      setError(messageOf(err));
      return false;
    }
  }
  useEffect(() => {
    update("GET");
  }, []);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (await update("POST", Object.fromEntries(new FormData(form)))) form.reset();
  }

  return (
    <Modal title="Share this document" onClose={onClose}>
      <form className="share-form" onSubmit={add}>
        <label>
          Email
          <input name="email" type="email" placeholder="bob@demo.test" required />
        </label>
        <label>
          Access
          <select name="role" defaultValue="viewer">
            <option value="viewer">Can view</option>
            <option value="editor">Can edit</option>
          </select>
        </label>
        <button className="primary">Share</button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!shares && !error && <p className="empty">Loading…</p>}
      {shares?.length === 0 && <p className="empty">Only you can open this document.</p>}
      <ul className="people">
        {shares?.map((share) => (
          <li key={share.user_id}>
            <div>
              <strong>{share.name}</strong>
              <span>{share.email}</span>
            </div>
            <select
              aria-label={`Access for ${share.name}`}
              value={share.role}
              onChange={(e) => update("POST", { email: share.email, role: e.target.value })}
            >
              <option value="viewer">Can view</option>
              <option value="editor">Can edit</option>
            </select>
            <button onClick={() => update("DELETE", { userId: share.user_id })} aria-label={`Remove ${share.name}`}>
              Remove
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
