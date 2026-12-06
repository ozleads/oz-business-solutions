import { requireApiStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { z } from "zod";

const schema = z.object({
  status: z.enum(["returned", "invalid", "queued"]).optional(),
  clientAccountId: z.string().trim().min(1).optional(),
});

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const gate = await requireApiStaff("leads");
  if (!gate.ok) return gate.response;
  const { id } = await context.params;
  const lead = await prisma.lead.findUnique({ where: { id } });
  if (!lead) return Response.json({ error: "That lead was not found." }, { status: 404 });

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Send the lead change as JSON." }, { status: 400 });
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: "That lead change is not valid." }, { status: 400 });

  if (parsed.data.clientAccountId) {
    if (lead.status !== "queued" && lead.status !== "returned") {
      return Response.json({ error: "Only a queued or returned lead can be assigned." }, { status: 409 });
    }
    const account = await prisma.clientAccount.findUnique({ where: { id: parsed.data.clientAccountId }, select: { id: true } });
    if (!account) return Response.json({ error: "That client was not found." }, { status: 404 });
    await prisma.lead.update({
      where: { id },
      data: { clientAccountId: account.id, status: "queued", deliveredAt: null, viewedAt: null },
    });
    await audit({ actorType: "staff", actorId: gate.user.id, action: "lead.assign", meta: { leadId: id, clientAccountId: account.id } });
    return Response.json({ ok: true });
  }

  if (!parsed.data.status) return Response.json({ error: "Choose a lead action." }, { status: 400 });
  await prisma.lead.update({
    where: { id },
    data: {
      status: parsed.data.status,
      ...(parsed.data.status === "queued" ? { deliveredAt: null, viewedAt: null } : {}),
    },
  });
  await audit({
    actorType: "staff",
    actorId: gate.user.id,
    action: parsed.data.status === "returned" ? "lead.drop" : "lead.status",
    meta: { leadId: id, status: parsed.data.status },
  });
  return Response.json({ ok: true });
}
