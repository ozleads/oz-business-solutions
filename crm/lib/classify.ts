import { createHmac, timingSafeEqual } from "crypto";

/** Short YES / Y / interested replies. Template echoes such as "Reply YES" are not a yes. */
const STRICT_YES = /^(?:(?:yes|y|interested)(?:[\s.,!?]*)|(?:i\s*'?m\s+)?interested[\s.,!?]*)$/i;
const STRICT_NO = /^no[\s.,!?]*$/i;
const STRICT_STOP = /^(?:stop|unsubscribe|cancel)[\s.,!?]*$/i;

export type InboundClass = "yes" | "no" | "stop" | "other";

export function normalizePhone(value: string | null | undefined): string {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (digits.length === 10) return `1${digits}`;
  return digits;
}

export function classifyInbound(body: string | null | undefined): InboundClass {
  const text = String(body ?? "").trim();
  if (!text || text.length > 48) return "other";
  if (/reply\s+yes/i.test(text)) return "other";
  if (STRICT_STOP.test(text)) return "stop";
  if (STRICT_NO.test(text)) return "no";
  if (STRICT_YES.test(text)) return "yes";
  return "other";
}

export function verifySignalHouseSignature(
  rawBody: string,
  headers: Headers,
  secret: string,
  now = Date.now(),
): { ok: true } | { ok: false; error: string } {
  const folded = new Map<string, string>();
  headers.forEach((value, key) => folded.set(key.toLowerCase(), value));
  let timestamp = "";
  const candidates: string[] = [];
  const v1 = folded.get("x-signalhouse-signature-v1") ?? "";
  for (const part of v1.split(",")) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (key === "t") timestamp = value;
    if (key === "v1" && value) candidates.push(value);
  }
  if (candidates.length === 0) {
    timestamp = folded.get("x-signalhouse-timestamp") ?? "";
    const legacy = folded.get("x-signalhouse-signature");
    if (legacy) candidates.push(legacy);
  }
  if (!timestamp || !/^\d+$/.test(timestamp) || candidates.length === 0) {
    return { ok: false, error: "Missing signature." };
  }
  if (Math.abs(now - Number(timestamp)) > 5 * 60 * 1000) {
    return { ok: false, error: "Stale signature." };
  }
  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  const expectedBuf = Buffer.from(expected);
  const match = candidates.some((candidate) => {
    const actual = Buffer.from(candidate);
    return actual.length === expectedBuf.length && timingSafeEqual(actual, expectedBuf);
  });
  return match ? { ok: true } : { ok: false, error: "Bad signature." };
}
