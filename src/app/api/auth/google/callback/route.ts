import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { logInWithGoogle, startSession } from "@/lib/auth";
import { HttpError } from "@/lib/errors";

/** Step 2: swap the code for the user's verified Google profile. */
export async function GET(req: NextRequest) {
  const { origin, searchParams } = req.nextUrl;
  try {
    const jar = await cookies();
    const [state, verifier] = jar.get("google_oauth")?.value.split(".") ?? [];
    jar.delete({ name: "google_oauth", path: "/api/auth/google" });
    const code = searchParams.get("code");
    if (!code || !state || state !== searchParams.get("state")) {
      throw new HttpError(400, "Google sign-in was cancelled or expired. Try again.");
    }
    const token = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({
        code,
        code_verifier: verifier,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: `${origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });
    if (!token.ok) throw new Error(`Google token exchange failed: ${token.status}`);
    const profile = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${(await token.json()).access_token}` },
    });
    if (!profile.ok) throw new Error(`Google profile request failed: ${profile.status}`);
    const { sub, email, email_verified, name } = await profile.json();
    if (!sub || !email || !email_verified) throw new HttpError(403, "Your Google email address is not verified.");
    await startSession((await logInWithGoogle({ sub, email, name: name || email })).id);
    return NextResponse.redirect(new URL("/", origin));
  } catch (err) {
    if (!(err instanceof HttpError)) console.error(err);
    const url = new URL("/login", origin);
    url.searchParams.set("error", err instanceof HttpError ? err.message : "Google sign-in failed. Try again.");
    return NextResponse.redirect(url);
  }
}
