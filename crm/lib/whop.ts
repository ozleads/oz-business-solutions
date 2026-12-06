import { createHmac, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";

const API = "https://api.whop.com/api/v1";
const FIVE_MINUTES_SECONDS = 5 * 60;

export function verifyWhopWebhook(
  rawBody: string,
  headers: Headers,
): { ok: true; id: string } | { ok: false; status: number; error: string } {
  const secret = process.env.WHOP_WEBHOOK_SECRET;
  if (!secret) return { ok: false, status: 503, error: "Whop webhook secret is not configured." };

  const id = headers.get("webhook-id");
  const timestamp = headers.get("webhook-timestamp");
  const signature = headers.get("webhook-signature");
  if (!id || !timestamp || !signature) return { ok: false, status: 401, error: "Missing webhook signature." };

  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > FIVE_MINUTES_SECONDS) {
    return { ok: false, status: 401, error: "Webhook timestamp is outside the allowed window." };
  }

  const expected = createHmac("sha256", secret).update(`${id}.${timestamp}.${rawBody}`).digest("base64");
  const expectedBuf = Buffer.from(expected);
  const match = signature.split(" ").some((part) => {
    const value = part.includes(",") ? (part.split(",")[1] ?? "") : part;
    const actual = Buffer.from(value);
    return actual.length === expectedBuf.length && timingSafeEqual(actual, expectedBuf);
  });
  if (!match) return { ok: false, status: 401, error: "Webhook signature did not match." };
  return { ok: true, id };
}

type WhopData = {
  id?: string;
  user_id?: string;
  email?: string;
  status?: string;
  plan_id?: string;
  membership_id?: string;
  metadata?: Record<string, unknown>;
  user?: { id?: string; email?: string };
  plan?: { id?: string };
  membership?: { id?: string };
  product?: { id?: string };
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function entitledFor(type: string, status: string | undefined): boolean | null {
  if (type === "membership.activated" || type === "payment.succeeded") return true;
  if (type === "membership.deactivated") return false;
  if (type !== "membership.updated") return null;
  if (!status) return null;
  if (status === "active" || status === "trialing" || status === "completed") return true;
  if (["canceled", "cancelled", "expired", "past_due", "unpaid", "inactive"].includes(status)) return false;
  return null;
}

function metaString(data: WhopData, key: string): string | null {
  const value = data.metadata?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export async function applyWhopEvent(webhookId: string, payload: unknown) {
  const marker = `"webhookId":"${webhookId}"`;
  const seen = await prisma.auditEvent.findFirst({
    where: { action: "whop.webhook", meta: { contains: marker } },
  });
  if (seen) return { duplicate: true, matched: true };

  const envelope = asRecord(payload);
  const type = typeof envelope.type === "string" ? envelope.type : "";
  const data = asRecord(envelope.data) as WhopData;
  const entitled = entitledFor(type, typeof data.status === "string" ? data.status : undefined);
  const membershipId = data.membership?.id ?? data.membership_id ?? (type.startsWith("membership.") ? data.id : undefined);
  const memberId = data.user?.id ?? data.user_id;
  const email = (data.user?.email ?? data.email ?? "").toLowerCase();
  const clientAccountId = metaString(data, "client_account_id") ?? metaString(data, "customer_id");
  const variantId = data.plan?.id ?? data.plan_id ?? data.product?.id ?? null;

  let account = clientAccountId ? await prisma.clientAccount.findUnique({ where: { id: clientAccountId } }) : null;
  if (!account && membershipId) {
    account = await prisma.clientAccount.findFirst({ where: { whopMembershipId: membershipId } });
  }
  if (!account && memberId) {
    account = await prisma.clientAccount.findFirst({ where: { whopMemberId: memberId } });
  }
  if (!account && email) {
    account = await prisma.clientAccount.findFirst({ where: { email } });
  }

  if (account && entitled !== null) {
    await prisma.clientAccount.update({
      where: { id: account.id },
      data: {
        whopEntitled: entitled,
        ...(memberId ? { whopMemberId: memberId } : {}),
        ...(membershipId ? { whopMembershipId: membershipId } : {}),
        ...(variantId ? { whopPlanVariantId: variantId } : {}),
      },
    });
  }

  await audit({
    actorType: "system",
    action: "whop.webhook",
    meta: { webhookId, type, matched: Boolean(account), entitled, clientAccountId: account?.id ?? null },
  });

  return { duplicate: false, matched: Boolean(account) };
}

export async function createCheckout(input: {
  variantId: string;
  clientAccountId: string;
}): Promise<{ purchaseUrl: string } | { configured: false; error: string } | { error: string }> {
  const key = process.env.WHOP_API_KEY;
  if (!key) return { configured: false, error: "Whop is not configured." };

  const body: Record<string, unknown> = {
    variant_id: input.variantId,
    metadata: { client_account_id: input.clientAccountId },
  };
  if (process.env.WHOP_ACCOUNT_ID) body.account_id = process.env.WHOP_ACCOUNT_ID;

  let response: Response;
  try {
    response = await fetch(`${API}/checkout_configurations`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return { error: "Whop could not be reached." };
  }
  const text = await response.text();
  if (!response.ok) return { error: `Whop returned ${response.status}. ${text.slice(0, 200)}` };
  let purchaseUrl = "";
  try {
    purchaseUrl = String((JSON.parse(text) as { purchase_url?: string }).purchase_url ?? "");
  } catch {
    return { error: "Whop did not return a purchase URL." };
  }
  if (!purchaseUrl) return { error: "Whop did not return a purchase URL." };
  return { purchaseUrl };
}
