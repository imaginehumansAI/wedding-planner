import { loadAll } from "@/server/db";
import { requireSession } from "@/server/session";
import { errorResponse } from "@/server/errors";

export async function GET() {
  const denied = await requireSession();
  if (denied) return denied;
  try {
    return Response.json(await loadAll(), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
