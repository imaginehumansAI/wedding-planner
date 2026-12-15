import { settingsSchema } from "@/lib/schemas";
import { saveSettings } from "@/server/db";
import { requireSession } from "@/server/session";
import { errorResponse, validationError } from "@/server/errors";

export async function PUT(request: Request) {
  const denied = await requireSession();
  if (denied) return denied;
  const parsed = settingsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return validationError(parsed.error);
  try {
    return Response.json(await saveSettings(parsed.data));
  } catch (e) {
    return errorResponse(e);
  }
}
