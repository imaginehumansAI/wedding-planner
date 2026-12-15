import { isCollection } from "@/lib/schemas";
import { deleteRow } from "@/server/db";
import { requireSession } from "@/server/session";
import { errorResponse } from "@/server/errors";

export async function DELETE(_request: Request, { params }: { params: Promise<{ collection: string; id: string }> }) {
  const denied = await requireSession();
  if (denied) return denied;
  const { collection, id } = await params;
  if (!isCollection(collection) || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) return Response.json({ error: "Not found." }, { status: 404 });
  try {
    await deleteRow(collection, id);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
