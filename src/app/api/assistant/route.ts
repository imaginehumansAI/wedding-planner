import { z } from "zod";
import { loadAll } from "@/server/db";
import { streamAnswer } from "@/server/assistant";
import { requireSession } from "@/server/session";
import { errorResponse, validationError } from "@/server/errors";

export const maxDuration = 300;

const bodySchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(8000) }))
    .min(1)
    .max(40)
    .refine((m) => m[m.length - 1].role === "user", "The last message must be a question."),
});

export async function POST(request: Request) {
  const denied = await requireSession();
  if (denied) return denied;
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: "Claude isn't set up yet. Add ANTHROPIC_API_KEY in Vercel." }, { status: 503 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return validationError(parsed.error);
  try {
    const data = await loadAll(); // always answer from the latest saved data
    return new Response(streamAnswer(data, parsed.data.messages), {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
