import type { EditorState } from "@tiptap/pm/state";
import { Step } from "@tiptap/pm/transform";
import { getVersion, receiveTransaction } from "prosemirror-collab";
import type { LiveReply } from "./live";

/**
 * Brings an editor up to date with a reply to a request made at version `asked`. Edits it already has are skipped,
 * because two requests can be under way at once. The editor's own unsent edits are moved on top of the new ones.
 */
export function follow(state: EditorState, asked: number, steps: LiveReply["steps"], client: string) {
  const fresh = steps.slice(getVersion(state) - asked);
  if (!fresh.length) return;
  return receiveTransaction(
    state,
    fresh.map(({ step }) => Step.fromJSON(state.schema, step)),
    fresh.map(({ mine }) => (mine ? client : "")),
    { mapSelectionBackward: true },
  ).setMeta("preventAutolink", true); // the person who typed the link already made it one
}
