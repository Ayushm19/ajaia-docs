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

/**
 * Applies edits sent by an editor. The result passes the same checks as a whole document.
 *
 * `since` holds other people's edits that the sender had not seen yet. The new edits are moved on top of those,
 * step for step the way the sender's own editor will do it (`rebaseSteps` in prosemirror-collab), so both agree.
 */
export function applySteps(content: JSONContent, input: unknown, since: unknown[] = []) {
  const steps: Step[] = [];
  const added = new Mapping(); // what these edits do to positions in the current document
  const moved = new Mapping(); // from the sender's document to the new one
  let node = schema.nodeFromJSON(content);
  try {
    const sent = (input as unknown[]).map((json) => Step.fromJSON(schema, json));
    for (const step of [...sent].reverse()) moved.appendMap(step.getMap().invert());
    for (const json of since) moved.appendMap(Step.fromJSON(schema, json).getMap());
    sent.forEach((original, i) => {
      const step = since.length ? original.map(moved.slice(sent.length - i)) : original;
      const doc = step?.apply(node).doc;
      if (!step || !doc) {
        if (since.length) return; // someone deleted the text this edit was about
        throw new Error("does not fit this document");
      }
      node = doc;
      steps.push(step);
      added.appendMap(step.getMap());
      moved.appendMap(step.getMap(), sent.length - i - 1);
    });
  } catch {
    throw new HttpError(400, "That edit is not valid.");
  }
  return { content: validateContent(node.toJSON()), steps: steps.map((step) => step.toJSON()), added, moved };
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
