import { listVersions, restoreVersion, saveVersion } from "@/lib/documents";
import { readJson, route } from "@/lib/route";

export const GET = route((user, _req, { id }) => listVersions(user.id, id));

/** With `restore`, brings back that version. Without it, saves the current state as a version. */
export const POST = route(async (user, req, { id }) => {
  const { restore } = await readJson(req);
  return restore === undefined ? saveVersion(user.id, id) : restoreVersion(user.id, id, restore);
});
