import { getDocument } from "@/lib/documents";
import { toMarkdown } from "@/lib/markdown";
import { route } from "@/lib/route";

export const GET = route(async (user, _req, { id }) => {
  const doc = await getDocument(user.id, id);
  const name = encodeURIComponent(`${doc.title}.md`).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`);
  return new Response(toMarkdown(doc.content), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="document.md"; filename*=UTF-8''${name}`,
    },
  });
});
