import type { JSONContent } from "@tiptap/core";

const escapeText = (s: string) => s.replace(/[\\`*_[\]<>~&]/g, "\\$&");
const escapeLineStart = (s: string) => s.replace(/^(\s*)([#+-]|\d+(?=[.)]))/gm, (_, ws, c) =>
  /\d/.test(c) ? `${ws}${c}\\` : `${ws}\\${c}`,
);
const WRAP: Record<string, [string, string]> = {
  italic: ["*", "*"],
  bold: ["**", "**"],
  strike: ["~~", "~~"],
  underline: ["<u>", "</u>"],
};

// ponytail: marks are wrapped per text run, so two touching runs with overlapping marks can look clumsy in strict parsers.
function inline(nodes: JSONContent[] = []): string {
  return nodes
    .map((node) => {
      if (node.type === "hardBreak") return "\\\n";
      const marks = node.marks ?? [];
      const [, before, core, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(node.text ?? "")!;
      if (!core) return before + after;
      const isCode = marks.some((m) => m.type === "code");
      const fence = core.includes("`") ? "``" : "`";
      const pad = core.includes("`") ? " " : "";
      let out = isCode ? fence + pad + core + pad + fence : escapeText(core);
      for (const [type, [open, close]] of Object.entries(WRAP)) {
        if (marks.some((m) => m.type === type)) out = open + out + close;
      }
      const href = marks.find((m) => m.type === "link")?.attrs?.href;
      if (typeof href === "string" && /^(https?:|mailto:)/i.test(href)) {
        out = `[${out}](<${href.replace(/[<>\s]/g, encodeURIComponent)}>)`;
      }
      return before + out + after;
    })
    .join("");
}

const indent = (s: string, prefix: string) =>
  s.split("\n").map((line, i) => (i && line ? prefix + line : line)).join("\n");

function block(node: JSONContent): string {
  const children = node.content ?? [];
  switch (node.type) {
    case "heading":
      return `${"#".repeat(node.attrs?.level ?? 1)} ${inline(children).replace(/\\?\n/g, " ")}`;
    case "bulletList":
    case "orderedList":
      return children
        .map((item, i) => {
          const marker = node.type === "bulletList" ? "- " : `${(node.attrs?.start ?? 1) + i}. `;
          const body = (item.content ?? []).map(block).join("\n");
          return marker + indent(body, " ".repeat(marker.length));
        })
        .join("\n");
    case "blockquote":
      return children.map(block).join("\n\n").replace(/^/gm, "> ");
    case "codeBlock": {
      const code = children.map((c) => c.text ?? "").join("");
      const longest = Math.max(2, ...(code.match(/`+/g) ?? []).map((run) => run.length));
      const fence = "`".repeat(longest + 1);
      return `${fence}${node.attrs?.language ?? ""}\n${code}\n${fence}`;
    }
    case "horizontalRule":
      return "---";
    default:
      return escapeLineStart(inline(children));
  }
}

export const toMarkdown = (doc: JSONContent) => `${(doc.content ?? []).map(block).join("\n\n").trim()}\n`;
