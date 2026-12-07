import { requireApiStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  signalHouseCampaignId: z.string().trim().max(80).optional(),
  signalHouseGroupId: z.string().trim().max(80).optional(),
  fromNumbers: z.string().trim().max(400).optional(),
  zips: z.string().trim().max(800).optional(),
  templateBody: z.string().trim().min(1).max(1000).optional(),
  roundIntervalDays: z.coerce.number().int().min(1).max(90).optional(),
  maxRounds: z.coerce.number().int().min(1).max(12).optional(),
  isActive: z.boolean().optional(),
  clientAccountId: z.string().trim().optional(),
});

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  const gate = await requireApiStaff("campaigns");
  if (!gate.ok) return gate.response;
  const { id } = await context.params;
  const campaign = await prisma.outreachCampaign.findUnique({ where: { id } });
  if (!campaign) return Response.json({ error: "That campaign was not found." }, { status: 404 });
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Send the campaign as JSON." }, { status: 400 });
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: "Check the campaign fields." }, { status: 400 });
  const data = parsed.data;
  if (campaign.side === "b2c" && data.clientAccountId) {
    const client = await prisma.clientAccount.findUnique({ where: { id: data.clientAccountId }, select: { id: true } });
    if (!client) return Response.json({ error: "That client was not found." }, { status: 404 });
  }
  await prisma.outreachCampaign.update({
    where: { id },
    data: {
      name: data.name,
      signalHouseCampaignId: data.signalHouseCampaignId === undefined ? undefined : data.signalHouseCampaignId || null,
      signalHouseGroupId: data.signalHouseGroupId === undefined ? undefined : data.signalHouseGroupId || null,
      fromNumbers: data.fromNumbers,
      zips: campaign.side === "b2c" ? data.zips : undefined,
      templateBody: data.templateBody,
      roundIntervalDays: data.roundIntervalDays,
      maxRounds: data.maxRounds,
      isActive: data.isActive,
      clientAccountId: campaign.side === "b2c" && data.clientAccountId ? data.clientAccountId : undefined,
    },
  });
  return Response.json({ ok: true });
}
