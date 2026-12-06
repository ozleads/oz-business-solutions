import { requireApiStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { CLIENT_STATUSES } from "@/lib/labels";
import { z } from "zod";

const createSchema = z.object({
  companyName: z.string().trim().min(1).max(160),
  contactName: z.string().trim().min(1).max(160),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  website: z.string().trim().max(300).optional().or(z.literal("")),
  niche: z.string().trim().min(1).max(120),
  geos: z.string().trim().min(1).max(300),
  offerNotes: z.string().trim().max(2000).optional().or(z.literal("")),
  dailyLeadCap: z.coerce.number().int().min(0).max(500).optional(),
  timezone: z.string().trim().min(1).max(80).optional(),
  priceCents: z.number().int().min(0).nullable().optional(),
  companyId: z.string().trim().optional().or(z.literal("")),
  ownerUserId: z.string().trim().optional().or(z.literal("")),
  status: z.enum(CLIENT_STATUSES).optional(),
});

export async function POST(request: Request) {
  const gate = await requireApiStaff("billing");
  if (!gate.ok) return gate.response;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Send the client as JSON." }, { status: 400 });
  }
  const parsed = createSchema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: "Check the client fields and try again." }, { status: 400 });
  const data = parsed.data;

  const account = await prisma.clientAccount.create({
    data: {
      companyName: data.companyName,
      contactName: data.contactName,
      email: data.email.toLowerCase(),
      phone: data.phone || null,
      website: data.website || null,
      niche: data.niche,
      geos: data.geos,
      offerNotes: data.offerNotes || null,
      dailyLeadCap: data.dailyLeadCap ?? 10,
      timezone: data.timezone || "America/Toronto",
      priceCents: data.priceCents ?? null,
      companyId: data.companyId || null,
      ownerUserId: data.ownerUserId || gate.user.id,
      status: data.status ?? "onboarding",
    },
  });
  await audit({
    actorType: "staff",
    actorId: gate.user.id,
    action: "client.create",
    meta: { clientAccountId: account.id },
  });
  return Response.json({ ok: true, clientAccountId: account.id });
}
