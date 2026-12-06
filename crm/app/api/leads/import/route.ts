import { requireApiStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { parseLeadImport } from "@/lib/leads";
import { z } from "zod";

const schema = z.object({
  clientAccountId: z.string().trim().min(1),
  raw: z.string().min(1).max(200_000),
});

export async function POST(request: Request) {
  const gate = await requireApiStaff("leads");
  if (!gate.ok) return gate.response;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Send the import as JSON." }, { status: 400 });
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: "Choose a client and paste the leads." }, { status: 400 });

  const account = await prisma.clientAccount.findUnique({ where: { id: parsed.data.clientAccountId }, select: { id: true } });
  if (!account) return Response.json({ error: "That client was not found." }, { status: 404 });
  const imported = parseLeadImport(parsed.data.raw);
  if (!imported.ok) return Response.json({ error: imported.error }, { status: 400 });

  await prisma.lead.createMany({
    data: imported.leads.map((lead) => ({
      clientAccountId: account.id,
      fullName: lead.fullName,
      phone: lead.phone,
      email: lead.email,
      city: lead.city,
      state: lead.state,
      source: "import",
      status: "queued" as const,
      createdByUserId: gate.user.id,
      rawPayload: JSON.stringify(lead),
    })),
  });
  await audit({
    actorType: "staff",
    actorId: gate.user.id,
    action: "lead.import",
    meta: { clientAccountId: account.id, count: imported.leads.length },
  });
  return Response.json({ ok: true, count: imported.leads.length });
}
