import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { importFile } from "@/lib/import";
import { toMarkdown } from "@/lib/markdown";
import { WELCOME_DOC } from "@/lib/welcome";
import { validateContent } from "@/lib/content";

const load = (name: string, body: string | Buffer) => importFile(name, Buffer.from(body as string));
const status = (code: number) => expect.objectContaining({ status: code });

test("Markdown survives import and export unchanged", async () => {
  const source = [
    "# Title",
    "Some **bold**, *italic*, <u>underlined</u>, ~~struck~~ and `code` text with a [link](<https://example.com/a>).",
    "- one\n- two\n  1. nested\n  2. again",
    "> quoted",
    "```js\nconst a = `1`;\n```",
    "---",
  ].join("\n\n");
  const { title, content } = await load("My notes.md", source);
  expect(title).toBe("My notes");
  expect(toMarkdown(content)).toBe(`${source}\n`);
});

test("text that looks like Markdown is escaped on export", async () => {
  const { content } = await load("a.txt", "# not a heading\n1. not a list *or bold*\n<b>x</b>");
  const again = await load("a.md", toMarkdown(content));
  expect(again.content).toEqual(content);
});

test("the welcome document fits the schema and round-trips", async () => {
  const doc = validateContent(WELCOME_DOC);
  expect((await load("w.md", toMarkdown(doc))).content).toEqual(doc);
});

test("plain text keeps paragraphs and line breaks", async () => {
  const { content } = await load("a.txt", "one\r\ntwo\r\n\r\nthree");
  expect(content.content).toEqual([
    { type: "paragraph", content: [{ type: "text", text: "one" }, { type: "hardBreak" }, { type: "text", text: "two" }] },
    { type: "paragraph", content: [{ type: "text", text: "three" }] },
  ]);
});

test("scripts in Markdown are inert", async () => {
  const { content } = await load("x.md", "<script>alert(1)</script>\n\n[click](javascript:alert(1))");
  expect(toMarkdown(content)).not.toMatch(/\]\(<?javascript/);
  expect(JSON.stringify(content)).not.toContain('"href":"javascript');
});

test("a Word file keeps its formatting", async () => {
  const { content } = await importFile("sample.docx", readFileSync(new URL("./sample.docx", import.meta.url)));
  const markdown = toMarkdown(content);
  expect(markdown).toContain("# Quarterly plan");
  expect(markdown).toContain("**bold**");
  expect(markdown).toContain("*italic*");
  expect(markdown).toContain("<u>underlined</u>");
  expect(markdown).toMatch(/- First point\n- Second point/);
});

test("unusable files are refused with a clear reason", async () => {
  await expect(load("a.pdf", "x")).rejects.toEqual(status(415));
  await expect(load("noextension", "x")).rejects.toEqual(status(415));
  await expect(load("a.txt", "")).rejects.toEqual(status(422));
  await expect(load("a.docx", "not a zip")).rejects.toEqual(status(422));
  await expect(load("a.txt", Buffer.from([0xff, 0xfe, 0x00]))).rejects.toEqual(status(422));
  await expect(load("a.txt", Buffer.alloc(4 * 1024 * 1024 + 1, "a"))).rejects.toEqual(status(413));
});
