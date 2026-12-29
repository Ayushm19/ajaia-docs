import { deleteDocument, getDocument, renameDocument } from "@/lib/documents";
import { readJson, route } from "@/lib/route";

export const GET = route((user, _req, { id }) => getDocument(user.id, id));

export const PATCH = route(async (user, req, { id }) => renameDocument(user.id, id, (await readJson(req)).title));

export const DELETE = route((user, _req, { id }) => deleteDocument(user.id, id));
