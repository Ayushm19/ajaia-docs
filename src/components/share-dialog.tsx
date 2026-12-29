"use client";

import { useEffect, useState, type FormEvent } from "react";
import { api, messageOf } from "@/lib/api";
import type { Share } from "@/lib/documents";
import { Modal } from "./modal";
import { Avatar } from "./person";
import RubberSegment from "./react-bits/RubberSegment";

const ROLES = [
  { value: "viewer", label: "Can view" },
  { value: "editor", label: "Can edit" },
];

function RoleSwitch({ label, value, onChange }: { label: string; value: string; onChange: (role: string) => void }) {
  return (
    <RubberSegment
      aria-label={label}
      items={ROLES}
      value={value}
      onChange={onChange}
      trackColor="#e6e8f1"
      thumbColor="#ffffff"
      textColor="#4a5070"
      activeTextColor="#1740c7"
      radius={8}
      inset={3}
    />
  );
}

export function ShareDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const [shares, setShares] = useState<Share[]>();
  const [error, setError] = useState("");
  const [role, setRole] = useState("viewer");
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
    if (await update("POST", { email: new FormData(form).get("email"), role })) form.reset();
  }

  return (
    <Modal title="Share" onClose={onClose}>
      <form className="share-form" onSubmit={add}>
        <label>
          Email
          <input name="email" type="email" placeholder="name@company.com" required />
        </label>
        <RoleSwitch label="Access for the new person" value={role} onChange={setRole} />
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
            <Avatar name={share.name} size={36} />
            <div>
              <strong>{share.name}</strong>
              <span>{share.email}</span>
            </div>
            <RoleSwitch
              label={`Access for ${share.name}`}
              value={share.role}
              onChange={(next) => update("POST", { email: share.email, role: next })}
            />
            <button className="quiet" onClick={() => update("DELETE", { userId: share.user_id })} aria-label={`Remove ${share.name}`}>
              Remove
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
