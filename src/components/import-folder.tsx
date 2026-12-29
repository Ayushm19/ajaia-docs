"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { UPLOAD_ACCEPT } from "@/lib/upload-limits";

// Browser only: it reads its colours through a canvas, so server markup would not match.
const Folder = dynamic(() => import("./react-bits/Folder"), { ssr: false });

const paper = (label: string) => ({ content: <span className="folder-label">{label}</span> });
const PAPERS = [paper(".docx"), paper(".md"), paper(".txt")];

/** Opens on hover, on keyboard focus, and when a file is dragged anywhere over the window. */
export function ImportFolder({ busy, onFile }: { busy: boolean; onFile: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [near, setNear] = useState(false);
  const [dragging, setDragging] = useState(false);
  const latest = useRef(onFile);
  latest.current = onFile;

  useEffect(() => {
    let depth = 0; // dragenter and dragleave also fire for every child element
    const hasFile = (e: DragEvent) => e.dataTransfer?.types.includes("Files");
    const enter = (e: DragEvent) => {
      if (hasFile(e) && ++depth === 1) setDragging(true);
    };
    const leave = (e: DragEvent) => {
      if (hasFile(e) && --depth <= 0) {
        depth = 0;
        setDragging(false);
      }
    };
    const over = (e: DragEvent) => hasFile(e) && e.preventDefault();
    const drop = (e: DragEvent) => {
      if (!hasFile(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      const file = e.dataTransfer?.files[0];
      if (file) latest.current(file);
    };
    const events = { dragenter: enter, dragleave: leave, dragover: over, drop };
    for (const [name, fn] of Object.entries(events)) window.addEventListener(name, fn as EventListener);
    return () => {
      for (const [name, fn] of Object.entries(events)) window.removeEventListener(name, fn as EventListener);
    };
  }, []);

  return (
    <div className="import" data-dragging={dragging || undefined}>
      <div className="import-folder" inert>
        <Folder
          items={PAPERS}
          open={near || dragging || busy}
          size={0.62}
          color="#1740c7"
          paperColor="#ffffff"
          theme="light"
          variant="matte"
          tilt={0}
          intro={false}
          draggable={false}
        />
      </div>
      <button
        className="import-button"
        disabled={busy}
        aria-describedby="import-help"
        onClick={() => input.current?.click()}
        onPointerEnter={() => setNear(true)}
        onPointerLeave={() => setNear(false)}
        onFocus={() => setNear(true)}
        onBlur={() => setNear(false)}
      >
        {busy ? "Importing…" : dragging ? "Drop it here" : "Import a file"}
      </button>
      <p id="import-help">
        Word, Markdown or plain text, up to 4 MB. Drop it anywhere on this page. Images are left out and tables become
        plain text.
      </p>
      <input
        ref={input}
        type="file"
        accept={UPLOAD_ACCEPT}
        aria-label="File to import"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onFile(file);
        }}
      />
    </div>
  );
}
