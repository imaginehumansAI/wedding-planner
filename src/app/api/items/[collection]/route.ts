import { z } from "zod";
import { collectionSchemas, isCollection } from "@/lib/schemas";
import { upsertMany } from "@/server/db";
import { requireSession } from "@/server/session";
import { errorResponse, validationError } from "@/server/errors";

/** Create or update rows. Body: { rows: [...] } (one or many). */
export async function POST(request: Request, { params }: { params: Promise<{ collection: string }> }) {
  const denied = await requireSession();
  if (denied) return denied;
  const { collection } = await params;
  if (!isCollection(collection)) return Response.json({ error: "Unknown list." }, { status: 404 });
  const schema = z.object({ rows: z.array(collectionSchemas[collection]).min(1).max(500) });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return validationError(parsed.error);
  try {
    const rows = parsed.data.rows.map((r) => ({ ...r, id: r.id || crypto.randomUUID() }));
    return Response.json({ rows: await upsertMany(collection, rows) });
  } catch (e) {
    return errorResponse(e);
  }
}
