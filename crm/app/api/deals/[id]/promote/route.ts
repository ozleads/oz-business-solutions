import { requireApiStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";

type Context = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: Context) {
  const gate = await requireApiStaff("billing");
  if (!gate.ok) return gate.response;
  const { id } = await context.params;
  const deal = await prisma.deal.findUnique({
    where: { id },
    include: { company: { include: { contacts: { orderBy: { createdAt: "asc" } } } }, primaryContact: true },
  });
  if (!deal) return Response.json({ error: "That deal was not found." }, { status: 404 });
  if (deal.stage !== "won") return Response.json({ error: "Only a won deal can be promoted." }, { status: 409 });

  const existing = await prisma.clientAccount.findFirst({ where: { companyId: deal.companyId } });
  if (existing) return Response.json({ ok: true, clientAccountId: existing.id, created: false });

  const contact = deal.primaryContact ?? deal.company.contacts[0];
  if (!contact?.email) return Response.json({ error: "Add a contact email before promoting this company." }, { status: 400 });

  const account = await prisma.clientAccount.create({
    data: {
      companyName: deal.company.name,
      contactName: contact.name,
      email: contact.email.toLowerCase(),
      phone: contact.phone,
      website: deal.company.website,
      niche: deal.company.industry || "General",
      geos: deal.company.region === "CA" ? "Canada" : "United States",
      offerNotes: deal.nextStep,
      status: "onboarding",
      priceCents: deal.valueCents || null,
      companyId: deal.companyId,
      ownerUserId: deal.ownerUserId,
    },
  });
  await audit({
    actorType: "staff",
    actorId: gate.user.id,
    action: "client.promote",
    meta: { dealId: deal.id, clientAccountId: account.id },
  });
  return Response.json({ ok: true, clientAccountId: account.id, created: true });
}
