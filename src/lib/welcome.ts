const text = (value: string, ...marks: string[]) => ({
  type: "text",
  text: value,
  ...(marks.length && { marks: marks.map((type) => ({ type })) }),
});
const p = (...content: object[]) => ({ type: "paragraph", content });
const li = (...content: object[]) => ({ type: "listItem", content: [p(...content)] });
const h = (level: number, value: string) => ({ type: "heading", attrs: { level }, content: [text(value)] });

export const WELCOME_DOC = {
  type: "doc",
  content: [
    h(1, "Welcome to Ajaia Docs"),
    p(
      text("This document belongs to "),
      text("Alice", "bold"),
      text(". Bob can "),
      text("edit", "italic"),
      text(" it and Carol can "),
      text("only view", "underline"),
      text(" it."),
    ),
    h(2, "Things to try"),
    {
      type: "orderedList",
      content: [
        li(text("Type here as Bob. Changes save automatically.")),
        li(text("Open it as Carol. The toolbar is gone and the server refuses edits.")),
        li(text("Open History to save, preview or restore a version.")),
        li(text("Import a .docx, .md or .txt file from the home page.")),
      ],
    },
  ],
};
