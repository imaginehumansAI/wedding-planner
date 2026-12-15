import type { ZodError } from "zod";

export function validationError(error: ZodError) {
  const first = error.issues[0];
  const field = first?.path?.join(".") || "";
  return Response.json({ error: `Please check ${field || "the form"}: ${first?.message ?? "invalid value"}` }, { status: 400 });
}

export function errorResponse(e: unknown) {
  console.error(e);
  return Response.json({ error: "That didn't save. Try again in a moment." }, { status: 500 });
}
