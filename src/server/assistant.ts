import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { ASSISTANT_MODEL, buildPlannerContext, SYSTEM_PROMPT } from "@/lib/assistant/prompt";
import type { PlannerData } from "@/lib/types";

export type ChatTurn = { role: "user" | "assistant"; content: string };

let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }));

/** Builds the request: fixed system prompt, then the live planner data, then the conversation. */
export function buildRequest(data: PlannerData, turns: ChatTurn[], now = new Date()) {
  return {
    model: ASSISTANT_MODEL,
    max_tokens: 16000,
    thinking: { type: "adaptive" as const },
    output_config: { effort: "medium" as const },
    cache_control: { type: "ephemeral" as const },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default" as const,
    system: [
      { type: "text" as const, text: SYSTEM_PROMPT },
      { type: "text" as const, text: buildPlannerContext(data, now) },
    ],
    messages: turns.map((t) => ({ role: t.role, content: t.content })),
  };
}

/** Streams Claude's reply as plain text chunks. */
export function streamAnswer(data: PlannerData, turns: ChatTurn[]): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  return new ReadableStream({
    async start(controller) {
      try {
        const stream = anthropic().beta.messages.stream(buildRequest(data, turns));
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            controller.enqueue(enc.encode(event.delta.text));
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal") {
          controller.enqueue(enc.encode("\n\nSorry, I can't help with that one. Try asking another way."));
        } else if (final.stop_reason === "max_tokens") {
          controller.enqueue(enc.encode("\n\n(That answer was cut short. Ask me to continue.)"));
        }
      } catch (e) {
        console.error(e);
        let msg = "Claude isn't available right now. Try again in a moment.";
        if (e instanceof Anthropic.AuthenticationError) msg = "Claude's API key is missing or wrong. Check ANTHROPIC_API_KEY in Vercel.";
        else if (e instanceof Anthropic.RateLimitError) msg = "Claude is busy right now. Try again in a minute.";
        controller.enqueue(enc.encode(`\n\n${msg}`));
      } finally {
        controller.close();
      }
    },
  });
}
