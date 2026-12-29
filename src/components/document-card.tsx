import Link from "next/link";
import type { CSSProperties } from "react";
import type { DocumentSummary } from "@/lib/documents";
import { TrashIcon } from "./icons";
import { Avatar, penOf } from "./person";

function ago(date: string) {
  const minutes = Math.round((Date.now() - new Date(date).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.round(minutes / 60)} h ago`;
  return new Date(date).toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "UTC" });
}

/** A sheet showing the document's own first lines. Shared sheets carry their owner's colour. */
export function DocumentCard({ doc, onDelete }: { doc: DocumentSummary; onDelete?: () => void }) {
  const mine = doc.role === "owner";
  return (
    <li className="card" style={mine ? undefined : ({ "--owner": penOf(doc.owner_name) } as CSSProperties)}>
      <Link href={`/d/${doc.id}`}>
        <span className="sheet" data-shared={!mine || undefined} aria-hidden="true">
          {doc.excerpt.map((line, i) => (
            <span key={i} className={`line-${line.kind}`}>
              {line.text}
            </span>
          ))}
          {doc.excerpt.length === 0 && <span className="line-blank">Blank page</span>}
        </span>
        <strong>{doc.title}</strong>
        <span className="card-meta">
          {mine ? (
            doc.share_count ? (
              `Shared with ${doc.share_count} ${doc.share_count === 1 ? "person" : "people"}`
            ) : (
              "Only you"
            )
          ) : (
            <>
              <Avatar name={doc.owner_name} size={20} />
              <span className="sr-only">Owned by </span>
              {doc.owner_name}
              <em className="badge">{doc.role === "editor" ? "Can edit" : "View only"}</em>
            </>
          )}
        </span>
        <time suppressHydrationWarning>Edited {ago(doc.updated_at)}</time>
      </Link>
      {onDelete && (
        <button className="icon-button" onClick={onDelete} aria-label={`Delete ${doc.title}`} title="Delete">
          <TrashIcon />
        </button>
      )}
    </li>
  );
}
