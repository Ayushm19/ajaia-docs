"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import type { ReactNode } from "react";
import { BulletsIcon, NumbersIcon, RedoIcon, UndoIcon } from "./icons";
import WarmTooltip, { WarmTooltipGroup } from "./react-bits/WarmTooltip";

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
  const button = (
    label: ReactNode,
    title: string,
    shortcut: string,
    run: () => void,
    pressed?: boolean,
    disabled?: boolean,
  ) => (
    <WarmTooltip content={title} shortcut={shortcut} side="bottom" surfaceColor="#14172b" inkColor="#ffffff" radius={6}>
      <button
        type="button"
        aria-label={title}
        aria-pressed={pressed}
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={run}
        className="tool"
      >
        {label}
      </button>
    </WarmTooltip>
  );

  return (
    <WarmTooltipGroup>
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
      {button(<b>B</b>, "Bold", "Ctrl B", () => chain().toggleBold().run(), on.bold)}
      {button(<em>I</em>, "Italic", "Ctrl I", () => chain().toggleItalic().run(), on.italic)}
      {button(<u>U</u>, "Underline", "Ctrl U", () => chain().toggleUnderline().run(), on.underline)}
      <i />
      {button(<BulletsIcon />, "Bulleted list", "Ctrl Shift 8", () => chain().toggleBulletList().run(), on.bullet)}
      {button(<NumbersIcon />, "Numbered list", "Ctrl Shift 7", () => chain().toggleOrderedList().run(), on.ordered)}
      <i />
      {button(<UndoIcon />, "Undo", "Ctrl Z", () => chain().undo().run(), undefined, !on.undo)}
      {button(<RedoIcon />, "Redo", "Ctrl Y", () => chain().redo().run(), undefined, !on.redo)}
    </div>
    </WarmTooltipGroup>
  );
}
