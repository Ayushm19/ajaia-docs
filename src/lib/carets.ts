import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { sendableSteps } from "prosemirror-collab";
import { penOf } from "@/components/person";
import type { Person } from "./live";

const key = new PluginKey<DecorationSet>("carets");

function flag({ name, typing }: Person) {
  const caret = document.createElement("span");
  caret.className = "caret";
  caret.style.setProperty("--owner", penOf(name));
  caret.toggleAttribute("data-typing", typing);
  caret.ariaHidden = "true"; // the top bar says the same in words
  caret.append(Object.assign(document.createElement("b"), { textContent: name.split(/\s+/)[0] }));
  return caret;
}

/** Shows where everyone else is in the text. */
export const Carets = Extension.create({
  name: "carets",
  addProseMirrorPlugins: () => [
    new Plugin<DecorationSet>({
      key,
      state: {
        init: () => DecorationSet.empty,
        apply: (tr, carets) => tr.getMeta(key) ?? carets.map(tr.mapping, tr.doc),
      },
      props: { decorations: (state) => key.getState(state) },
    }),
  ],
});

/** Positions come from the server's copy, so they are moved past whatever this editor has not sent yet. */
export function placeCarets(state: EditorState, people: Person[]) {
  const unsent = sendableSteps(state)?.steps ?? [];
  const carets = people.flatMap((person) => {
    if (person.caret === null) return [];
    const at = unsent.reduce((position, step) => step.getMap().map(position, -1), person.caret);
    return Decoration.widget(Math.min(at, state.doc.content.size), () => flag(person), {
      key: `${person.client} ${person.typing}`,
      side: -1,
      ignoreSelection: true,
    });
  });
  return state.tr.setMeta(key, DecorationSet.create(state.doc, carets));
}
