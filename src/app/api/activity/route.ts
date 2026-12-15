import { activitySchema } from "@/lib/schemas";
import { addActivity } from "@/server/db";
import { requireSession } from "@/server/session";
import { errorResponse, validationError } from "@/server/errors";

/** Add one line to the "Recent changes" log. Body: { who, text }. */
export async function POST(request: Request) {
  const denied = await requireSession();
  if (denied) return denied;
  const parsed = activitySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return validationError(parsed.error);
  try {
    return Response.json(await addActivity(parsed.data.who, parsed.data.text));
  } catch (e) {
    return errorResponse(e);
  }
}
