import StarterKit from "@tiptap/starter-kit";

/** The one document schema, shared by the editor, server validation and file import. */
// trailingNode would add a blank line every time everything is selected and restyled
export const extensions = [StarterKit.configure({ heading: { levels: [1, 2, 3] }, trailingNode: false })];
