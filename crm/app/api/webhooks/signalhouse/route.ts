import { verifySignalHouseSignature } from "@/lib/classify";
import { applyInbound, parseSignalHouseInbound } from "@/lib/outreach";

export async function POST(request: Request) {
  const raw = await request.text();
  const secret = process.env.SIGNAL_HOUSE_WEBHOOK_SECRET?.trim();
  if (secret) {
    const check = verifySignalHouseSignature(raw, request.headers, secret);
    if (!check.ok) return Response.json({ error: check.error }, { status: 401 });
  } else if (process.env.OZ_ALLOW_UNSIGNED_SIGNALHOUSE !== "1") {
    return Response.json({ error: "Signal House webhook secret is not set." }, { status: 503 });
  }

  let payload: unknown;
  try {
    payload = raw ? JSON.parse(raw) : null;
  } catch {
    return Response.json({ error: "Send JSON." }, { status: 400 });
  }
  const parsed = parseSignalHouseInbound(payload, request.headers.get("x-signalhouse-delivery-id"));
  if (!parsed) return Response.json({ error: "Unrecognized inbound message." }, { status: 400 });
  if ("ignore" in parsed) return Response.json({ ok: true, ignored: parsed.ignore });
  const result = await applyInbound(parsed);
  return Response.json(result);
}
