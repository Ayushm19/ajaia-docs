import { getSchema, type JSONContent } from "@tiptap/core";
import { Slice } from "@tiptap/pm/model";
import { Mapping, ReplaceStep, Step } from "@tiptap/pm/transform";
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

/** Applies edits sent by an editor. The result passes the same checks as a whole document. */
export function applySteps(content: JSONContent, input: unknown) {
  const steps: unknown[] = [];
  const mapping = new Mapping();
  let node = schema.nodeFromJSON(content);
  try {
    for (const json of input as unknown[]) {
      const step = Step.fromJSON(schema, json);
      const { doc } = step.apply(node);
      if (!doc) throw new Error("does not fit this document");
      node = doc;
      mapping.appendMap(step.getMap());
      steps.push(step.toJSON());
    }
  } catch {
    throw new HttpError(400, "That edit is not valid.");
  }
  return { content: validateContent(node.toJSON()), steps, mapping };
}

/** The edit that turns one document into another. */
export const replaceAll = (from: JSONContent, to: JSONContent) =>
  new ReplaceStep(0, schema.nodeFromJSON(from).content.size, new Slice(schema.nodeFromJSON(to).content, 0, 0)).toJSON();

export function validateTitle(input: unknown): string {
  if (typeof input !== "string") throw new HttpError(400, "The title must be text.");
  const title = input.replace(/\s+/g, " ").trim();
  if (title.length > 200) throw new HttpError(400, "The title must be 200 characters or fewer.");
  return title || "Untitled document";
}
