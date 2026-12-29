"use client";

import { useEditorState, type Editor } from "@tiptap/react";

export function Toolbar({ editor }: { editor: Editor }) {
  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      level: [1, 2, 3].find((level) => e.isActive("heading", { level })) ?? 0,
      undo: e.can().undo(),
      redo: e.can().redo(),
    }),
  });
  const chain = () => editor.chain().focus();
  // mousedown would move focus out of the text and drop the selection
  const button = (label: string, title: string, run: () => void, pressed?: boolean, disabled?: boolean) => (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={pressed}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={run}
      className={`tool tool-${title.split(" ")[0].toLowerCase()}`}
    >
      {label}
    </button>
  );

  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      <select
        aria-label="Text style"
        value={on.level}
        onChange={(e) => {
          const level = Number(e.target.value);
          if (level) chain().setHeading({ level: level as 1 | 2 | 3 }).run();
          else chain().setParagraph().run();
        }}
      >
        <option value={0}>Normal text</option>
        <option value={1}>Heading 1</option>
        <option value={2}>Heading 2</option>
        <option value={3}>Heading 3</option>
      </select>
      {button("B", "Bold (Ctrl+B)", () => chain().toggleBold().run(), on.bold)}
      {button("I", "Italic (Ctrl+I)", () => chain().toggleItalic().run(), on.italic)}
      {button("U", "Underline (Ctrl+U)", () => chain().toggleUnderline().run(), on.underline)}
      <i />
      {button("• List", "Bulleted list", () => chain().toggleBulletList().run(), on.bullet)}
      {button("1. List", "Numbered list", () => chain().toggleOrderedList().run(), on.ordered)}
      <i />
      {button("Undo", "Undo (Ctrl+Z)", () => chain().undo().run(), undefined, !on.undo)}
      {button("Redo", "Redo (Ctrl+Y)", () => chain().redo().run(), undefined, !on.redo)}
    </div>
  );
}
