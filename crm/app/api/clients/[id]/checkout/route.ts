import { requireApiStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { createCheckout } from "@/lib/whop";

type Context = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: Context) {
  const gate = await requireApiStaff("billing");
  if (!gate.ok) return gate.response;
  const { id } = await context.params;
  const account = await prisma.clientAccount.findUnique({ where: { id } });
  if (!account) return Response.json({ error: "That client was not found." }, { status: 404 });
  if (!account.whopPlanVariantId) {
    return Response.json({ error: "Set a Whop plan variant id on this client first." }, { status: 400 });
  }

  const result = await createCheckout({ variantId: account.whopPlanVariantId, clientAccountId: account.id });
  if ("configured" in result) return Response.json({ error: result.error, configured: false }, { status: 409 });
  if ("error" in result) return Response.json({ error: result.error }, { status: 502 });

  await audit({
    actorType: "staff",
    actorId: gate.user.id,
    action: "whop.checkout",
    meta: { clientAccountId: account.id },
  });
  return Response.json({ ok: true, purchaseUrl: result.purchaseUrl });
}
