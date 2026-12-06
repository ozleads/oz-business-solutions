import { requireApiStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { countDeliveredInPeriod } from "@/lib/leads";
import { cplMicros, dollarsToMicros, pullCampaignSpend } from "@/lib/signal-house";
import { z } from "zod";

const schema = z.object({
  mode: z.enum(["pull", "manual"]),
  periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  messageSpendDollars: z.string().optional(),
  feeDollars: z.string().optional(),
  leadCount: z.number().int().min(0).max(100000).optional(),
});

type Context = { params: Promise<{ id: string }> };

function day(value: string, end: boolean): Date {
  return new Date(`${value}T${end ? "23:59:59.999" : "00:00:00.000"}Z`);
}

export async function POST(request: Request, context: Context) {
  const gate = await requireApiStaff("costs");
  if (!gate.ok) return gate.response;
  const { id } = await context.params;
  const account = await prisma.clientAccount.findUnique({ where: { id } });
  if (!account) return Response.json({ error: "That client was not found." }, { status: 404 });

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Send the cost snapshot as JSON." }, { status: 400 });
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: "Use a start date, an end date, and a valid amount." }, { status: 400 });
  const periodStart = day(parsed.data.periodStart, false);
  const periodEnd = day(parsed.data.periodEnd, true);
  if (periodEnd < periodStart) return Response.json({ error: "The end date is before the start date." }, { status: 400 });

  let messageSpendMicros = 0n;
  let feeMicros = 0n;
  if (parsed.data.mode === "pull") {
    if (!account.signalHouseCampaignId || !account.signalHouseGroupId) {
      return Response.json({ error: "This client needs a Signal House campaign id and group id." }, { status: 400 });
    }
    const pulled = await pullCampaignSpend({
      groupId: account.signalHouseGroupId,
      campaignId: account.signalHouseCampaignId,
      periodStart,
      periodEnd,
    });
    if (!pulled.configured) {
      return Response.json({ error: "Signal House is not configured.", configured: false }, { status: 409 });
    }
    if ("error" in pulled) return Response.json({ error: pulled.error }, { status: 502 });
    messageSpendMicros = pulled.messageSpendMicros;
    feeMicros = pulled.feeMicros;
  } else {
    const message = dollarsToMicros(parsed.data.messageSpendDollars ?? "0");
    const fee = dollarsToMicros(parsed.data.feeDollars ?? "0");
    if (message === null || fee === null) return Response.json({ error: "Enter spend and fees in dollars." }, { status: 400 });
    messageSpendMicros = message;
    feeMicros = fee;
  }

  const leadCount =
    parsed.data.leadCount ?? (await countDeliveredInPeriod(account.id, periodStart, periodEnd));
  const snapshot = await prisma.campaignCostSnapshot.create({
    data: {
      clientAccountId: account.id,
      signalHouseCampaignId: account.signalHouseCampaignId || "manual",
      periodStart,
      periodEnd,
      messageSpendMicros,
      feeMicros,
      leadCount,
      cplMicros: cplMicros(messageSpendMicros, feeMicros, leadCount),
    },
  });
  await audit({
    actorType: "staff",
    actorId: gate.user.id,
    action: parsed.data.mode === "pull" ? "cost.pull" : "cost.manual",
    meta: { clientAccountId: account.id, snapshotId: snapshot.id },
  });
  return Response.json({ ok: true, snapshotId: snapshot.id });
}
