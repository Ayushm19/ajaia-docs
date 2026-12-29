import { logIn, startSession } from "@/lib/auth";
import { publicRoute, readJson } from "@/lib/route";

export const POST = publicRoute(async (req) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  await startSession((await logIn(await readJson(req), ip)).id);
});
