import type { EditorState, Transaction } from "@tiptap/pm/state";
import { Step } from "@tiptap/pm/transform";
import { getVersion, receiveTransaction, sendableSteps } from "prosemirror-collab";
import type { LiveReply } from "./live";

/**
 * Brings an editor up to date with a reply to a request made at version `asked`. Edits it already has are skipped,
 * because two requests can be under way at once. Other people's edits go in underneath the editor's own unsent ones,
 * and its own are ticked off as saved.
 */
export function follow(state: EditorState, asked: number, steps: LiveReply["steps"], client: string, apply: (tr: Transaction) => EditorState) {
  let left = steps.slice(getVersion(state) - asked);
  while (left.length) {
    // One author at a time, in order: the library can only tick off its own edits at the start of a batch
    const { mine } = left[0];
    const end = left.findIndex((step) => step.mine !== mine);
    const batch = left.slice(0, end < 0 ? undefined : end).map(({ step }) => Step.fromJSON(state.schema, step));
    left = left.slice(batch.length);
    if (mine) {
      const unsent = sendableSteps(state)?.steps.slice(0, batch.length) ?? [];
      const same = JSON.stringify(unsent) === JSON.stringify(batch);
      if (!same) throw new Error("This window no longer matches the saved document.");
    }
    const tr = receiveTransaction(state, batch, batch.map(() => (mine ? client : "")), { mapSelectionBackward: true });
    state = apply(tr.setMeta("preventAutolink", true)); // the person who typed the link already made it one
  }
}
