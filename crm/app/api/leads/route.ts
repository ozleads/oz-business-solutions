import { requireApiStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { z } from "zod";

const schema = z.object({
  clientAccountId: z.string().trim().min(1),
  fullName: z.string().trim().min(1).max(160),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  email: z.string().trim().max(200).optional().or(z.literal("")),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  state: z.string().trim().max(80).optional().or(z.literal("")),
  source: z.string().trim().max(80).optional().or(z.literal("")),
});

export async function POST(request: Request) {
  const gate = await requireApiStaff("leads");
  if (!gate.ok) return gate.response;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Send the lead as JSON." }, { status: 400 });
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: "A lead needs a client and a name." }, { status: 400 });

  const account = await prisma.clientAccount.findUnique({ where: { id: parsed.data.clientAccountId }, select: { id: true } });
  if (!account) return Response.json({ error: "That client was not found." }, { status: 404 });

  const lead = await prisma.lead.create({
    data: {
      clientAccountId: account.id,
      fullName: parsed.data.fullName,
      phone: parsed.data.phone || null,
      email: parsed.data.email || null,
      city: parsed.data.city || null,
      state: parsed.data.state || null,
      source: parsed.data.source || "staff",
      status: "queued",
      createdByUserId: gate.user.id,
      rawPayload: JSON.stringify(parsed.data),
    },
  });
  await audit({ actorType: "staff", actorId: gate.user.id, action: "lead.create", meta: { leadId: lead.id, clientAccountId: account.id } });
  return Response.json({ ok: true, leadId: lead.id });
}
