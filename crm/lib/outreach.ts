import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { classifyInbound, normalizePhone, type InboundClass } from "@/lib/classify";
import { addDays, startOfZonedDay } from "@/lib/day";
import type { ContactBucket, OutreachSide, SuppressReason } from "@prisma/client";

const COUNTED = ["delivered", "viewed", "contacted"] as const;

export type ParsedInbound = {
  shMessageId: string;
  deliveryId: string | null;
  body: string;
  senderPhone: string;
  campaignExternalId: string | null;
  inReplyToMessageId: string | null;
  receivedAt: Date;
  raw: unknown;
};

export function parseSignalHouseInbound(payload: unknown, deliveryId?: string | null): ParsedInbound | { ignore: string } | null {
  if (!payload || typeof payload !== "object") return null;
  const root = payload as Record<string, unknown>;
  if (typeof root.event === "string" && root.event !== "MESSAGE_RECEIVED") return { ignore: root.event };
  const message = unwrapMessage(root);
  if (!message) return null;
  const direction = String(message.direction ?? "INBOUND").toUpperCase();
  if (direction !== "INBOUND") return { ignore: direction };
  const shMessageId = String(message._id ?? message.id ?? root.identifier ?? "");
  if (!shMessageId) return null;
  const created = message.createdAt ? new Date(String(message.createdAt)) : new Date();
  return {
    shMessageId,
    deliveryId: deliveryId || null,
    body: String(message.messageBody ?? message.body ?? ""),
    senderPhone: String(message.senderPhoneNumber ?? message.from ?? ""),
    campaignExternalId: message.campaignId ? String(message.campaignId) : null,
    inReplyToMessageId: message.inReplyToMessageId ? String(message.inReplyToMessageId) : null,
    receivedAt: Number.isNaN(created.getTime()) ? new Date() : created,
    raw: payload,
  };
}

function unwrapMessage(root: Record<string, unknown>): Record<string, unknown> | null {
  const meta = root.metaData;
  if (meta && typeof meta === "object") {
    const bag = meta as Record<string, unknown>;
    const message = bag.Message ?? bag.message;
    if (message && typeof message === "object") return message as Record<string, unknown>;
  }
  if (root.messageBody || root.senderPhoneNumber || root._id) return root;
  return null;
}

export async function isSuppressed(phoneNormalized: string, campaign: { id: string; side: OutreachSide }) {
  const rows = await prisma.suppression.findMany({ where: { phoneNormalized } });
  return rows.some(
    (row) =>
      row.scope === "global" ||
      (row.scope === "side" && row.side === campaign.side) ||
      (row.scope === "campaign" && row.campaignId === campaign.id),
  );
}

async function writeSuppression(input: {
  phoneNormalized: string;
  scope: "global" | "side" | "campaign";
  side?: OutreachSide | null;
  campaignId?: string | null;
  reason: SuppressReason;
}) {
  const existing = await prisma.suppression.findFirst({
    where: {
      phoneNormalized: input.phoneNormalized,
      scope: input.scope,
      side: input.side ?? null,
      campaignId: input.campaignId ?? null,
      reason: input.reason,
    },
  });
  if (existing) return existing;
  return prisma.suppression.create({
    data: {
      phoneNormalized: input.phoneNormalized,
      scope: input.scope,
      side: input.side ?? null,
      campaignId: input.campaignId ?? null,
      reason: input.reason,
    },
  });
}

export async function applyInbound(parsed: ParsedInbound) {
  const duplicate = await prisma.inboundMessage.findFirst({
    where: {
      OR: [{ shMessageId: parsed.shMessageId }, ...(parsed.deliveryId ? [{ deliveryId: parsed.deliveryId }] : [])],
    },
  });
  if (duplicate) return { ok: true as const, duplicate: true, classification: duplicate.classification };

  const kind = classifyInbound(parsed.body);
  const phone = normalizePhone(parsed.senderPhone);
  const contact = phone ? await matchContact(parsed, phone) : null;
  const classification = bucketFor(kind);
  const blocked = contact ? await isSuppressed(phone, contact.campaign) || contact.bucket === "suppressed" : false;
  const applied = blocked ? "suppressed" : classification;

  const message = await prisma.inboundMessage.create({
    data: {
      shMessageId: parsed.shMessageId,
      deliveryId: parsed.deliveryId,
      contactId: contact?.id ?? null,
      body: parsed.body,
      rawJson: JSON.stringify(parsed.raw),
      receivedAt: parsed.receivedAt,
      classification: applied,
    },
  });

  if (!contact) {
    await audit({ actorType: "system", action: "bucket_move", meta: { inboundMessageId: message.id, unmatched: true, classification: applied } });
    return { ok: true as const, duplicate: false, classification: applied, contactId: null };
  }

  if (kind === "stop" && phone) {
    await writeSuppression({ phoneNormalized: phone, scope: "global", reason: "stop" });
    await prisma.outreachContact.updateMany({
      where: { phoneNormalized: phone },
      data: { bucket: "suppressed", suppressReason: "stop", followUpStopped: true, lastInboundAt: parsed.receivedAt, lastInboundBody: parsed.body },
    });
  } else if (kind === "no" && phone && !blocked) {
    await writeSuppression({
      phoneNormalized: phone,
      scope: "campaign",
      campaignId: contact.campaignId,
      side: contact.side,
      reason: "no",
    });
    await prisma.outreachContact.update({
      where: { id: contact.id },
      data: {
        bucket: "suppressed",
        suppressReason: "no",
        followUpStopped: true,
        lastInboundAt: parsed.receivedAt,
        lastInboundBody: parsed.body,
        shInboundMessageId: parsed.shMessageId,
        conversationPreview: parsed.body.slice(0, 240),
      },
    });
  } else if (!blocked && kind === "yes") {
    await prisma.outreachContact.update({
      where: { id: contact.id },
      data: {
        bucket: "yes",
        followUpStopped: true,
        lastInboundAt: parsed.receivedAt,
        lastInboundBody: parsed.body,
        shInboundMessageId: parsed.shMessageId,
        conversationPreview: parsed.body.slice(0, 240),
      },
    });
  } else if (!blocked) {
    await prisma.outreachContact.update({
      where: { id: contact.id },
      data: {
        bucket: "other",
        lastInboundAt: parsed.receivedAt,
        lastInboundBody: parsed.body,
        shInboundMessageId: parsed.shMessageId,
        conversationPreview: parsed.body.slice(0, 240),
      },
    });
  } else {
    await prisma.outreachContact.update({
      where: { id: contact.id },
      data: { lastInboundAt: parsed.receivedAt, lastInboundBody: parsed.body, conversationPreview: parsed.body.slice(0, 240) },
    });
  }

  await audit({
    actorType: "system",
    action: kind === "no" || kind === "stop" || blocked ? "suppressed" : "bucket_move",
    meta: { contactId: contact.id, campaignId: contact.campaignId, classification: applied, shMessageId: parsed.shMessageId },
  });
  return { ok: true as const, duplicate: false, classification: applied, contactId: contact.id };
}

function bucketFor(kind: InboundClass): ContactBucket {
  if (kind === "yes") return "yes";
  if (kind === "no" || kind === "stop") return "suppressed";
  return "other";
}

async function matchContact(parsed: ParsedInbound, phone: string) {
  if (parsed.inReplyToMessageId) {
    const byReply = await prisma.outreachContact.findFirst({
      where: { shOutboundIds: { contains: parsed.inReplyToMessageId } },
      include: { campaign: true },
    });
    if (byReply) return byReply;
  }
  if (parsed.campaignExternalId) {
    const campaign = await prisma.outreachCampaign.findFirst({
      where: { signalHouseCampaignId: parsed.campaignExternalId },
    });
    if (campaign) {
      const existing = await prisma.outreachContact.findUnique({
        where: { campaignId_phoneNormalized: { campaignId: campaign.id, phoneNormalized: phone } },
        include: { campaign: true },
      });
      if (existing) return existing;
      return prisma.outreachContact.create({
        data: {
          phoneNormalized: phone,
          side: campaign.side,
          campaignId: campaign.id,
          clientAccountId: campaign.clientAccountId,
          bucket: "no_reply",
        },
        include: { campaign: true },
      });
    }
  }
  return prisma.outreachContact.findFirst({
    where: { phoneNormalized: phone },
    include: { campaign: true },
    orderBy: { lastOutboundAt: "desc" },
  });
}

export function isDueForRound(
  contact: { bucket: ContactBucket; followUpStopped: boolean; roundNumber: number; lastOutboundAt: Date | null },
  campaign: { roundIntervalDays: number; maxRounds: number },
  now = new Date(),
) {
  if (contact.bucket !== "no_reply" || contact.followUpStopped) return false;
  const nextRound = contact.lastOutboundAt ? contact.roundNumber + 1 : contact.roundNumber;
  if (nextRound > campaign.maxRounds) return false;
  if (!contact.lastOutboundAt) return true;
  return contact.lastOutboundAt.getTime() + campaign.roundIntervalDays * 24 * 60 * 60 * 1000 <= now.getTime();
}

export async function queueNextRound(campaignId: string, actorId: string) {
  const campaign = await prisma.outreachCampaign.findUnique({ where: { id: campaignId } });
  if (!campaign) return { ok: false as const, error: "That campaign was not found." };
  const contacts = await prisma.outreachContact.findMany({
    where: { campaignId, bucket: "no_reply", followUpStopped: false },
  });
  const due = [];
  for (const contact of contacts) {
    if (!isDueForRound(contact, campaign)) continue;
    if (await isSuppressed(contact.phoneNormalized, campaign)) continue;
    due.push(contact);
  }
  const now = new Date();
  for (const contact of due) {
    await prisma.outreachContact.update({
      where: { id: contact.id },
      data: {
        roundNumber: contact.lastOutboundAt ? contact.roundNumber + 1 : contact.roundNumber,
        lastOutboundAt: now,
      },
    });
  }
  if (due.length > 0) {
    await audit({
      actorType: "staff",
      actorId,
      action: "round_queued",
      meta: { campaignId, count: due.length, contactIds: due.map((contact) => contact.id) },
    });
  }
  const csv = ["phone,name,round,campaign", ...due.map((contact) => `${contact.phoneNormalized},"${(contact.name ?? "").replaceAll('"', '""')}",${contact.lastOutboundAt ? contact.roundNumber + 1 : contact.roundNumber},${campaign.name}`)].join("\n");
  const key = process.env.SIGNAL_HOUSE_API_KEY;
  return {
    ok: true as const,
    count: due.length,
    csv,
    send: key
      ? { wired: false as const, todo: "TODO: POST this list to Signal House. The key is set, but outbound send is not wired. Rows are marked scheduled only." }
      : { wired: false as const, todo: "SIGNAL_HOUSE_API_KEY is unset. The list is exported and marked scheduled. No SMS was sent." },
  };
}

export async function deliverQualified(contactId: string, actorId: string, override: boolean) {
  const contact = await prisma.outreachContact.findUnique({ where: { id: contactId }, include: { campaign: true } });
  if (!contact || contact.side !== "b2c" || contact.bucket !== "yes") {
    return { ok: false as const, error: "Only a homeowner Yes can be qualified." };
  }
  if (!contact.campaign.clientAccountId) return { ok: false as const, error: "This campaign has no client." };
  const account = await prisma.clientAccount.findUnique({ where: { id: contact.campaign.clientAccountId } });
  if (!account) return { ok: false as const, error: "That client was not found." };
  const start = startOfZonedDay(account.timezone);
  const used = await prisma.lead.count({
    where: {
      clientAccountId: account.id,
      status: { in: [...COUNTED] },
      deliveredAt: { gte: start, lt: addDays(start, 1) },
    },
  });
  if (used >= account.dailyLeadCap && !override) {
    return { ok: false as const, error: "Today’s cap is full.", cap: true, used, dailyLeadCap: account.dailyLeadCap };
  }
  const tail = contact.phoneNormalized.slice(-10);
  const conflict = tail
    ? await prisma.lead.findFirst({
        where: {
          clientAccountId: { not: account.id },
          phone: { contains: tail },
          status: { not: "invalid" },
        },
      })
    : null;
  if (conflict && !override) {
    return {
      ok: false as const,
      error: `This phone is already with another client. An admin can override.`,
      cap: false,
    };
  }
  const existing = await prisma.lead.findFirst({
    where: { clientAccountId: account.id, source: "signal_house_yes", phone: { contains: contact.phoneNormalized.slice(-10) } },
  });
  if (existing) return { ok: true as const, leadId: existing.id, already: true };
  const lead = await prisma.lead.create({
    data: {
      clientAccountId: account.id,
      fullName: contact.name || "Homeowner",
      phone: contact.phoneNormalized,
      source: "signal_house_yes",
      status: "delivered",
      deliveredAt: new Date(),
      createdByUserId: actorId,
      rawPayload: JSON.stringify({
        outreachContactId: contact.id,
        campaignId: contact.campaignId,
        snippet: contact.lastInboundBody,
      }),
    },
  });
  await prisma.outreachContact.update({ where: { id: contact.id }, data: { clientAccountId: account.id } });
  await audit({ actorType: "staff", actorId, action: "qualified", meta: { contactId: contact.id, clientAccountId: account.id } });
  await audit({
    actorType: "staff",
    actorId,
    action: "delivered",
    meta: { contactId: contact.id, leadId: lead.id, clientAccountId: account.id, override },
  });
  return { ok: true as const, leadId: lead.id, already: false };
}

export async function createClientFromYes(contactId: string, actorId: string) {
  const contact = await prisma.outreachContact.findUnique({ where: { id: contactId } });
  if (!contact || contact.side !== "b2b" || contact.bucket !== "yes") {
    return { ok: false as const, error: "Only a contractor Yes can become a client." };
  }
  if (contact.clientAccountId) return { ok: true as const, clientAccountId: contact.clientAccountId, already: true };
  const account = await prisma.clientAccount.create({
    data: {
      companyName: contact.name || `Contractor ${contact.phoneNormalized}`,
      contactName: contact.name || "Contractor",
      email: `${contact.phoneNormalized}@contractors.invalid`,
      phone: contact.phoneNormalized,
      niche: "Contractor",
      geos: "",
      status: "lead",
      ownerUserId: actorId,
    },
  });
  await prisma.outreachContact.update({
    where: { id: contact.id },
    data: { clientAccountId: account.id, staffContactedAt: new Date() },
  });
  await audit({
    actorType: "staff",
    actorId,
    action: "bucket_move",
    meta: { contactId: contact.id, clientAccountId: account.id, createdClient: true },
  });
  return { ok: true as const, clientAccountId: account.id, already: false };
}

export async function pullInbound(actorId: string) {
  const key = process.env.SIGNAL_HOUSE_API_KEY;
  if (!key) return { ok: true as const, configured: false, imported: 0 };
  const campaigns = await prisma.outreachCampaign.findMany({
    where: { isActive: true, signalHouseGroupId: { not: null } },
  });
  let imported = 0;
  for (const campaign of campaigns) {
    if (!campaign.signalHouseGroupId) continue;
    const end = new Date();
    const start = new Date(end.getTime() - 14 * 24 * 60 * 60 * 1000);
    for (let page = 1; page <= 3; page += 1) {
      const url = new URL("/message", "https://v2.signalhouse.io");
      url.searchParams.set("groupId", campaign.signalHouseGroupId);
      url.searchParams.set("direction", "INBOUND");
      url.searchParams.set("page", String(page));
      url.searchParams.set("pageSize", "100");
      url.searchParams.set("startDate", start.toISOString().slice(0, 10));
      url.searchParams.set("endDate", end.toISOString().slice(0, 10));
      if (campaign.signalHouseCampaignId) url.searchParams.set("campaignId", campaign.signalHouseCampaignId);
      const response = await fetch(url, { headers: { Authorization: `Bearer ${key}` } });
      if (!response.ok) break;
      const payload = (await response.json()) as unknown;
      const rows = Array.isArray(payload)
        ? payload
        : payload && typeof payload === "object" && Array.isArray((payload as { messages?: unknown[] }).messages)
          ? (payload as { messages: unknown[] }).messages
          : payload && typeof payload === "object" && Array.isArray((payload as { data?: unknown[] }).data)
            ? (payload as { data: unknown[] }).data
            : [];
      if (rows.length === 0) break;
      for (const row of rows) {
        const parsed = parseSignalHouseInbound(row);
        if (!parsed || "ignore" in parsed) continue;
        const result = await applyInbound(parsed);
        if (!result.duplicate) imported += 1;
      }
      if (rows.length < 100) break;
    }
  }
  await audit({ actorType: "staff", actorId, action: "bucket_move", meta: { backfill: true, imported } });
  return { ok: true as const, configured: true, imported };
}
