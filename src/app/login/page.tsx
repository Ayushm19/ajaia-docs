import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { currentUser, googleEnabled } from "@/lib/auth";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  if (await currentUser()) redirect("/");
  const { error } = await searchParams;
  return <LoginForm google={googleEnabled()} initialError={typeof error === "string" ? error : ""} />;
}
