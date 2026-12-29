import { createDocument } from "@/lib/documents";
import { HttpError } from "@/lib/errors";
import { importFile } from "@/lib/import";
import { route } from "@/lib/route";

export const POST = route(async (user, req) => {
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Choose a file to import.");
  const { title, content } = await importFile(file.name, Buffer.from(await file.arrayBuffer()));
  return createDocument(user.id, title, content);
});
