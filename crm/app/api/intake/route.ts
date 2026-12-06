import { allowedOrigin, json } from "@/lib/http";
import { createIntake } from "@/lib/mutations";
import { firstIssue, intakeSchema } from "@/lib/validators";

export async function OPTIONS(request: Request) {
  const origin = request.headers.get("origin");
  const allowed = allowedOrigin(request);
  if (origin && !allowed) return json({ error: "Origin not allowed." }, 403);
  return json({ ok: true }, 204, allowed);
}

export async function POST(request: Request) {
  const originHeader = request.headers.get("origin");
  const origin = allowedOrigin(request);
  if (originHeader && !origin) return json({ error: "Origin not allowed." }, 403);

  let payload: unknown;
  try {
    const text = await request.text();
    if (text.length > 20_000) return json({ error: "That note is too long." }, 413, origin);
    payload = JSON.parse(text);
  } catch {
    return json({ error: "Send the form as JSON." }, 400, origin);
  }

  const parsed = intakeSchema.safeParse(payload);
  if (!parsed.success) return json({ error: firstIssue(parsed.error) }, 400, origin);

  try {
    const result = await createIntake(parsed.data);
    return json({ ok: true, dealId: result.dealId }, 201, origin);
  } catch (error) {
    console.error("intake failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "We could not save that enquiry." }, 500, origin);
  }
}
