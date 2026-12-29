import type { JSONContent } from "@tiptap/core";
import { generateJSON } from "@tiptap/html/server";
import mammoth from "mammoth";
import { Marked } from "marked";
import { validateContent, validateTitle } from "./content";
import { HttpError } from "./errors";
import { extensions } from "./extensions";
import { MAX_UPLOAD_BYTES } from "./upload-limits";

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Raw HTML in Markdown is kept as visible text, never parsed. <u> is allowed because our own export writes it.
const markdown = new Marked({
  renderer: { html: ({ text }) => (/^<\/?u>$/i.test(text.trim()) ? text : escapeHtml(text)) },
});

function decodeText(bytes: Buffer) {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (text.includes("\0")) throw new Error("binary");
    return text.replace(/\r\n?/g, "\n");
  } catch {
    throw new HttpError(422, "This file is not UTF-8 text. Save it as UTF-8 and try again.");
  }
}

function fromPlainText(text: string): JSONContent {
  const paragraphs = text.trim().split(/\n\s*\n/);
  return {
    type: "doc",
    content: paragraphs.map((paragraph) => ({
      type: "paragraph",
      content: paragraph
        .split("\n")
        .flatMap((line, i): JSONContent[] => [
          ...(i ? [{ type: "hardBreak" }] : []),
          ...(line ? [{ type: "text", text: line }] : []),
        ]),
    })),
  };
}

async function docxToHtml(buffer: Buffer) {
  try {
    const { value } = await mammoth.convertToHtml(
      { buffer },
      { styleMap: ["u => u"], convertImage: mammoth.images.imgElement(async () => ({ src: "" })) },
    );
    return value;
  } catch {
    throw new HttpError(422, "This .docx file could not be read. It may be damaged or password protected.");
  }
}

export async function importFile(name: string, bytes: Buffer): Promise<{ title: string; content: JSONContent }> {
  if (bytes.length === 0) throw new HttpError(422, "This file is empty.");
  if (bytes.length > MAX_UPLOAD_BYTES) throw new HttpError(413, "Files must be 4 MB or smaller.");

  const [, base, extension] = /^(.*)\.([^.]+)$/.exec(name) ?? [];
  let content: JSONContent;
  switch (extension?.toLowerCase()) {
    case "txt":
      content = fromPlainText(decodeText(bytes));
      break;
    case "md":
      // marked ends code blocks with a newline, which would add a blank line on every import
      content = generateJSON((await markdown.parse(decodeText(bytes))).replace(/\n<\/code>/g, "</code>"), extensions);
      break;
    case "docx":
      content = generateJSON(await docxToHtml(bytes), extensions);
      break;
    default:
      throw new HttpError(415, "Unsupported file type. Upload a .txt, .md or .docx file.");
  }
  return { title: validateTitle((base ?? "").slice(0, 200)), content: validateContent(content) };
}
