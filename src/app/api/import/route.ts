import { fromAppBackup, isPrototypeBackup } from "@/lib/importer";
import { importData, loadAll } from "@/server/db";
import { requireSession } from "@/server/session";
import { errorResponse } from "@/server/errors";

/** Restore a backup file from this app or from the first planner. Body: { backup, mode: "merge" | "replace" } */
export async function POST(request: Request) {
  const denied = await requireSession();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { backup?: unknown; mode?: string } | null;
  if (!body || !isPrototypeBackup(body.backup)) {
    return Response.json({ error: "That file isn't a wedding planner backup." }, { status: 400 });
  }
  const mode = body.mode === "replace" ? "replace" : "merge";
  try {
    const { data, skipped } = fromAppBackup(body.backup);
    await importData(data, mode);
    return Response.json({ data: await loadAll(), skipped });
  } catch (e) {
    return errorResponse(e);
  }
}
