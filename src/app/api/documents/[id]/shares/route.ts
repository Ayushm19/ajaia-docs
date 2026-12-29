import { listShares, shareDocument, unshareDocument } from "@/lib/documents";
import { readJson, route } from "@/lib/route";

export const GET = route((user, _req, { id }) => listShares(user.id, id));

export const POST = route(async (user, req, { id }) => {
  const { email, role } = await readJson(req);
  return shareDocument(user.id, id, email, role);
});

export const DELETE = route(async (user, req, { id }) => unshareDocument(user.id, id, (await readJson(req)).userId));
