import { redirect } from "next/navigation";
import { Dashboard } from "@/components/dashboard";
import { currentUser } from "@/lib/auth";
import { listDocuments } from "@/lib/documents";

export default async function Home() {
  const user = await currentUser();
  if (!user) redirect("/login");
  // Dates become strings here, matching what the API returns.
  return <Dashboard user={user} documents={JSON.parse(JSON.stringify(await listDocuments(user.id)))} />;
}
