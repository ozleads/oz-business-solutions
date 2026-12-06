import { requireApiStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { can } from "@/lib/rbac";
import { CLIENT_STATUSES } from "@/lib/labels";
import { z } from "zod";

const patchSchema = z.object({
  companyName: z.string().trim().min(1).max(160).optional(),
  contactName: z.string().trim().min(1).max(160).optional(),
  email: z.string().trim().email().max(200).optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  website: z.string().trim().max(300).nullable().optional(),
  niche: z.string().trim().min(1).max(120).optional(),
  geos: z.string().trim().min(1).max(300).optional(),
  offerNotes: z.string().trim().max(4000).nullable().optional(),
  status: z.enum(CLIENT_STATUSES).optional(),
  dailyLeadCap: z.number().int().min(0).max(500).optional(),
  timezone: z.string().trim().min(1).max(80).optional(),
  priceCents: z.number().int().min(0).nullable().optional(),
  ownerUserId: z.string().trim().nullable().optional(),
  whopMemberId: z.string().trim().max(120).nullable().optional(),
  whopMembershipId: z.string().trim().max(120).nullable().optional(),
  whopPlanVariantId: z.string().trim().max(120).nullable().optional(),
  signalHouseCampaignId: z.string().trim().max(120).nullable().optional(),
  signalHouseBrandId: z.string().trim().max(120).nullable().optional(),
  signalHouseGroupId: z.string().trim().max(120).nullable().optional(),
});

type Context = { params: Promise<{ id: string }> };

function blank(value: string | null | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export async function POST(request: Request, context: Context) {
  const gate = await requireApiStaff("clients");
  if (!gate.ok) return gate.response;
  const { id } = await context.params;
  const account = await prisma.clientAccount.findUnique({ where: { id } });
  if (!account) return Response.json({ error: "That client was not found." }, { status: 404 });

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Send the client as JSON." }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: "Check the client fields and try again." }, { status: 400 });

  const data: Record<string, unknown> = {};
  const src = parsed.data;
  if (can(gate.user.role, "billing")) {
    if (src.companyName !== undefined) data.companyName = src.companyName;
    if (src.contactName !== undefined) data.contactName = src.contactName;
    if (src.email !== undefined) data.email = src.email.toLowerCase();
    if (src.phone !== undefined) data.phone = blank(src.phone);
    if (src.website !== undefined) data.website = blank(src.website);
    if (src.niche !== undefined) data.niche = src.niche;
    if (src.geos !== undefined) data.geos = src.geos;
    if (src.offerNotes !== undefined) data.offerNotes = blank(src.offerNotes);
    if (src.status !== undefined) data.status = src.status;
    if (src.dailyLeadCap !== undefined) data.dailyLeadCap = src.dailyLeadCap;
    if (src.timezone !== undefined) data.timezone = src.timezone;
    if (src.priceCents !== undefined) data.priceCents = src.priceCents;
    if (src.ownerUserId !== undefined) data.ownerUserId = src.ownerUserId || null;
    if (src.whopMemberId !== undefined) data.whopMemberId = blank(src.whopMemberId);
    if (src.whopMembershipId !== undefined) data.whopMembershipId = blank(src.whopMembershipId);
    if (src.whopPlanVariantId !== undefined) data.whopPlanVariantId = blank(src.whopPlanVariantId);
  }
  if (can(gate.user.role, "signal")) {
    if (src.signalHouseCampaignId !== undefined) data.signalHouseCampaignId = blank(src.signalHouseCampaignId);
    if (src.signalHouseBrandId !== undefined) data.signalHouseBrandId = blank(src.signalHouseBrandId);
    if (src.signalHouseGroupId !== undefined) data.signalHouseGroupId = blank(src.signalHouseGroupId);
  }
  if (Object.keys(data).length === 0) {
    return Response.json({ error: "You cannot change those fields." }, { status: 403 });
  }

  await prisma.clientAccount.update({ where: { id }, data });
  await audit({ actorType: "staff", actorId: gate.user.id, action: "client.update", meta: { clientAccountId: id } });
  return Response.json({ ok: true });
}
