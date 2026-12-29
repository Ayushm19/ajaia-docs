import { signUp, startSession } from "@/lib/auth";
import { publicRoute, readJson } from "@/lib/route";

export const POST = publicRoute(async (req) => {
  await startSession((await signUp(await readJson(req))).id);
});
