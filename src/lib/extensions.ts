import StarterKit from "@tiptap/starter-kit";

/** The one document schema, shared by the editor, server validation and file import. */
export const extensions = [StarterKit.configure({ heading: { levels: [1, 2, 3] } })];
