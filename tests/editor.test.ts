import { Editor } from "@tiptap/core";
import { expect, test } from "vitest";
import { extensions, loadContent } from "../src/lib/extensions";

const paragraph = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
function open(text: string) {
  const editor = new Editor({ element: null, extensions, content: paragraph(text) });
  // Without a browser window the editor starts with no plugins, so no undo history either
  editor.view.updateState(editor.state.reconfigure({ plugins: editor.extensionManager.plugins }));
  return editor;
}

test("restyling everything does not add blank lines", () => {
  const editor = open("Plan");
  for (const level of [1, 2, 3] as const) editor.chain().selectAll().setHeading({ level }).run();
  expect(editor.getJSON().content).toHaveLength(1);
  expect(editor.isActive("heading", { level: 3 })).toBe(true);
});

test("undo never erases what someone else wrote", () => {
  const editor = open("Alice");
  editor.commands.insertContentAt(6, { type: "text", text: " typed this" });
  loadContent(editor, paragraph("Bob wrote this"));
  editor.commands.undo();
  expect(editor.getText()).toBe("Bob wrote this");
  editor.commands.insertContentAt(15, { type: "text", text: " and Alice added this" });
  editor.commands.undo();
  expect(editor.getText()).toBe("Bob wrote this");
});
