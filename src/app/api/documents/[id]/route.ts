import { deleteDocument, getDocument, renameDocument, saveContent } from "@/lib/documents";
import { readJson, route } from "@/lib/route";

export const GET = route((user, _req, { id }) => getDocument(user.id, id));

export const PATCH = route(async (user, req, { id }) => {
  const body = await readJson(req);
  return "title" in body
    ? renameDocument(user.id, id, body.title)
    : saveContent(user.id, id, body.content, body.version);
});

export const DELETE = route((user, _req, { id }) => deleteDocument(user.id, id));
