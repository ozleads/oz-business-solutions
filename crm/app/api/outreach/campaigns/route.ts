import { requireApiStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { z } from "zod";

const schema = z.object({
  side: z.enum(["b2b", "b2c"]),
  name: z.string().trim().min(1).max(160),
  signalHouseCampaignId: z.string().trim().max(80).optional().or(z.literal("")),
  signalHouseGroupId: z.string().trim().max(80).optional().or(z.literal("")),
  fromNumbers: z.string().trim().max(400).optional().or(z.literal("")),
  clientAccountId: z.string().trim().optional().or(z.literal("")),
  zips: z.string().trim().max(800).optional().or(z.literal("")),
  templateBody: z.string().trim().min(1).max(1000),
  roundIntervalDays: z.coerce.number().int().min(1).max(90).default(3),
  maxRounds: z.coerce.number().int().min(1).max(12).default(3),
});

export async function POST(request: Request) {
  const gate = await requireApiStaff("campaigns");
  if (!gate.ok) return gate.response;
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Send the campaign as JSON." }, { status: 400 });
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: "Check the campaign name, template, and side." }, { status: 400 });
  if (parsed.data.side === "b2c" && !parsed.data.clientAccountId) {
    return Response.json({ error: "A homeowner campaign needs a client." }, { status: 400 });
  }
  if (parsed.data.side === "b2c" && parsed.data.clientAccountId) {
    const client = await prisma.clientAccount.findUnique({ where: { id: parsed.data.clientAccountId }, select: { id: true } });
    if (!client) return Response.json({ error: "That client was not found." }, { status: 404 });
  }
  const campaign = await prisma.outreachCampaign.create({
    data: {
      side: parsed.data.side,
      name: parsed.data.name,
      signalHouseCampaignId: parsed.data.signalHouseCampaignId || null,
      signalHouseGroupId: parsed.data.signalHouseGroupId || null,
      fromNumbers: parsed.data.fromNumbers || "",
      clientAccountId: parsed.data.side === "b2c" ? parsed.data.clientAccountId || null : null,
      zips: parsed.data.side === "b2c" ? parsed.data.zips || null : null,
      templateBody: parsed.data.templateBody,
      roundIntervalDays: parsed.data.roundIntervalDays,
      maxRounds: parsed.data.maxRounds,
    },
  });
  await audit({ actorType: "staff", actorId: gate.user.id, action: "bucket_move", meta: { campaignId: campaign.id, created: true } });
  return Response.json({ ok: true, id: campaign.id });
}
