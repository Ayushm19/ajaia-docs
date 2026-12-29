import { currentUser, type User } from "./auth";
import { HttpError } from "./errors";

type Params = Record<string, string>;
type Context = { params: Promise<any> };

/** Turns a function into a JSON endpoint with one consistent error format. */
export const publicRoute =
  (fn: (req: Request, params: Params) => Promise<unknown>) => async (req: Request, ctx: Context) => {
    try {
      const result = await fn(req, await ctx.params);
      return result instanceof Response ? result : Response.json(result ?? {});
    } catch (err) {
      if (err instanceof HttpError) return Response.json({ error: err.message }, { status: err.status });
      console.error(err);
      return Response.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
    }
  };

/** Same, but requires a logged-in user. */
export const route = (fn: (user: User, req: Request, params: Params) => Promise<unknown>) =>
  publicRoute(async (req, params) => {
    const user = await currentUser();
    if (!user) throw new HttpError(401, "Your session has ended. Log in again.");
    return fn(user, req, params);
  });

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  const body = await req.json().catch(() => null);
  if (typeof body !== "object" || body === null) throw new HttpError(400, "Expected a JSON object.");
  return body;
}
