import { applyWhopEvent, verifyWhopWebhook } from "@/lib/whop";

export async function POST(request: Request) {
  const raw = await request.text();
  const verified = verifyWhopWebhook(raw, request.headers);
  if (!verified.ok) return Response.json({ error: verified.error }, { status: verified.status });

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Webhook body was not JSON." }, { status: 400 });
  }
  const result = await applyWhopEvent(verified.id, payload);
  return Response.json({ ok: true, duplicate: result.duplicate, matched: result.matched });
}
