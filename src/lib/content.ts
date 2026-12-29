import { getSchema, type JSONContent } from "@tiptap/core";
import { HttpError } from "./errors";
import { extensions } from "./extensions";

export const EMPTY_DOC: JSONContent = { type: "doc", content: [{ type: "paragraph" }] };
const MAX_CONTENT_BYTES = 2_000_000;
const schema = getSchema(extensions);

/** Rejects anything the editor could not have produced. Returns it normalised. */
export function validateContent(input: unknown): JSONContent {
  if (Buffer.byteLength(JSON.stringify(input) ?? "") > MAX_CONTENT_BYTES) {
    throw new HttpError(413, "This document is too large to save (2 MB limit).");
  }
  try {
    const node = schema.nodeFromJSON(input);
    if (node.type !== schema.topNodeType) throw new Error("not a document");
    node.check();
    return node.toJSON();
  } catch {
    throw new HttpError(400, "The document content is not valid.");
  }
}

export function validateTitle(input: unknown): string {
  if (typeof input !== "string") throw new HttpError(400, "The title must be text.");
  const title = input.replace(/\s+/g, " ").trim();
  if (title.length > 200) throw new HttpError(400, "The title must be 200 characters or fewer.");
  return title || "Untitled document";
}
