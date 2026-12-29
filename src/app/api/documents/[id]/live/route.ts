import { sync } from "@/lib/live";
import { readJson, route } from "@/lib/route";

export const POST = route(async (user, req, { id }) => sync(user.id, id, await readJson(req)));
