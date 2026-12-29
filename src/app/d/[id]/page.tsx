import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DocumentEditor } from "@/components/document-editor";
import { currentUser } from "@/lib/auth";
import { getDocument } from "@/lib/documents";
import { HttpError } from "@/lib/errors";

export const metadata: Metadata = { title: "Document · Ajaia Docs" };

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const doc = await getDocument(user.id, (await params).id).catch((err) => {
    if (err instanceof HttpError) notFound();
    throw err;
  });
  return <DocumentEditor doc={JSON.parse(JSON.stringify(doc))} />;
}
