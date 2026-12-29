import { createDocument, listDocuments } from "@/lib/documents";
import { readJson, route } from "@/lib/route";

export const GET = route((user) => listDocuments(user.id));

export const POST = route(async (user, req) => {
  const { title, content } = await readJson(req);
  return createDocument(user.id, title, content);
});
