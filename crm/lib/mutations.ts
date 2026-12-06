import type { Deal, User } from "@prisma/client";
import { prisma } from "@/lib/db";
import { formatMoney } from "@/lib/format";
import { OPEN_STAGES, PACKAGE_LABEL, STAGE_LABEL, type ComposerType, type PackageIntent, type Region } from "@/lib/labels";
import { departmentForNeed, inferPackage } from "@/lib/routing";

type Fail = { ok: false; error: string; status: number };
type Ok<T> = { ok: true } & T;

function fail(status: number, error: string): Fail {
  return { ok: false, status, error };
}

export type IntakeInput = {
  name: string;
  email: string;
  company: string;
  region: Region;
  need: string;
  message: string;
};

function formBody(input: IntakeInput): string {
  const companyLine = input.company.trim() ? `Company: ${input.company.trim()}` : "Company: (not given)";
  return [`Website form · ${input.need}`, companyLine, `Region: ${input.region === "US" ? "United States" : "Canada"}`, "", input.message.trim()].join(
    "\n",
  );
}

/**
 * Website submissions land in this database: Contact + Deal(new_lead) + Activity(form).
 * A repeat enquiry from the same email attaches to their open deal instead of opening a second one.
 * GoHighLevel is out. No sync. SMS, dialer, calendars, and funnels are later in-house phases.
 * OzLeadz clients are a separate record. Winning a deal does not create one by itself.
 */
export async function createIntake(input: IntakeInput): Promise<Ok<{ dealId: string }>> {
  const dealId = await prisma.$transaction(async (tx) => {
    const email = input.email.toLowerCase();
    const companyGiven = input.company.trim();
    const companyName = companyGiven || input.name.trim();
    const departmentInterest = departmentForNeed(input.need);
    const existing = await tx.contact.findFirst({
      where: { email },
      orderBy: { createdAt: "asc" },
    });

    let companyId: string;
    let contactId: string;

    if (existing) {
      companyId = existing.companyId;
      contactId = existing.id;
      await tx.contact.update({
        where: { id: contactId },
        data: { departmentInterest },
      });
    } else {
      // Fine at Phase 1 volume. A case-insensitive unique index belongs with Postgres later.
      const companies = await tx.company.findMany({ select: { id: true, name: true } });
      const match = companies.find((company) => company.name.trim().toLowerCase() === companyName.toLowerCase());
      if (match) {
        companyId = match.id;
      } else {
        const created = await tx.company.create({
          data: {
            name: companyName,
            region: input.region,
            notes: companyGiven ? null : "Created from the website form. No company name was given.",
          },
        });
        companyId = created.id;
      }
      const contact = await tx.contact.create({
        data: {
          companyId,
          name: input.name.trim(),
          email,
          source: "website",
          departmentInterest,
        },
      });
      contactId = contact.id;
    }

    const body = formBody(input);
    const open = await tx.deal.findFirst({
      where: { primaryContactId: contactId, stage: { in: [...OPEN_STAGES] } },
      orderBy: { createdAt: "desc" },
    });

    if (open) {
      await tx.activity.create({
        data: {
          type: "form",
          body,
          contactId,
          companyId: open.companyId,
          dealId: open.id,
        },
      });
      await tx.deal.update({
        where: { id: open.id },
        data: { nextStep: "Reply to the new website enquiry." },
      });
      return open.id;
    }

    const packageIntent: PackageIntent = inferPackage(input.need, input.message);
    const deal = await tx.deal.create({
      data: {
        companyId,
        primaryContactId: contactId,
        stage: "new_lead",
        packageIntent,
        valueCents: 0,
        nextStep: "Reply to the website enquiry.",
        activities: {
          create: {
            type: "form",
            body,
            contactId,
            companyId,
          },
        },
      },
    });
    return deal.id;
  });

  return { ok: true, dealId };
}

function describeChange(before: Deal, after: Deal & { owner: { name: string } | null }, actor: string): string | null {
  const bits: string[] = [];
  if (before.stage !== after.stage) bits.push(`stage → ${STAGE_LABEL[after.stage]}`);
  if (before.packageIntent !== after.packageIntent) bits.push(`package → ${PACKAGE_LABEL[after.packageIntent]}`);
  if (before.valueCents !== after.valueCents) bits.push(`value → ${formatMoney(after.valueCents)}`);
  if (before.ownerUserId !== after.ownerUserId) bits.push(`owner → ${after.owner?.name ?? "Unassigned"}`);
  if ((before.nextStep ?? "") !== (after.nextStep ?? "")) {
    bits.push(after.nextStep?.trim() ? `next step → ${after.nextStep.trim()}` : "next step cleared");
  }
  if ((before.lostReason ?? "") !== (after.lostReason ?? "")) bits.push("lost reason updated");
  if (before.primaryContactId !== after.primaryContactId) bits.push("primary contact changed");
  if (bits.length === 0) return null;
  return `${actor} updated the deal: ${bits.join(", ")}.`;
}

export type DealPatch = {
  stage?: Deal["stage"];
  packageIntent?: Deal["packageIntent"];
  valueCents?: number;
  ownerUserId?: string | null;
  nextStep?: string | null;
  lostReason?: string | null;
  primaryContactId?: string | null;
};

export async function updateDeal(actor: User, id: string, patch: DealPatch): Promise<Ok<{ dealId: string }> | Fail> {
  const deal = await prisma.deal.findUnique({ where: { id } });
  if (!deal) return fail(404, "Deal not found.");

  let ownerId = patch.ownerUserId;
  if (ownerId === "me") ownerId = actor.id;
  if (typeof ownerId === "string") {
    const owner = await prisma.user.findUnique({ where: { id: ownerId }, select: { id: true } });
    if (!owner) return fail(400, "That owner is not on the desk.");
  }

  if (typeof patch.primaryContactId === "string") {
    const contact = await prisma.contact.findUnique({ where: { id: patch.primaryContactId } });
    if (!contact || contact.companyId !== deal.companyId) return fail(400, "That contact is not on this company.");
  }

  const nextStage = patch.stage ?? deal.stage;
  const nextLost = patch.lostReason !== undefined ? patch.lostReason : deal.lostReason;
  if (nextStage === "lost" && !nextLost?.trim()) {
    return fail(400, "Add a lost reason before marking the deal lost.");
  }

  const data: {
    stage?: Deal["stage"];
    packageIntent?: Deal["packageIntent"];
    valueCents?: number;
    nextStep?: string | null;
    lostReason?: string | null;
    owner?: { connect: { id: string } } | { disconnect: true };
    primaryContact?: { connect: { id: string } } | { disconnect: true };
  } = {};

  if (patch.stage && patch.stage !== deal.stage) data.stage = patch.stage;
  if (patch.packageIntent && patch.packageIntent !== deal.packageIntent) data.packageIntent = patch.packageIntent;
  if (patch.valueCents !== undefined && patch.valueCents !== deal.valueCents) data.valueCents = patch.valueCents;
  if (patch.nextStep !== undefined) {
    const next = patch.nextStep?.trim() || null;
    if (next !== deal.nextStep) data.nextStep = next;
  }
  if (ownerId === null && deal.ownerUserId) data.owner = { disconnect: true };
  if (typeof ownerId === "string" && ownerId !== deal.ownerUserId) data.owner = { connect: { id: ownerId } };
  if (patch.primaryContactId === null && deal.primaryContactId) data.primaryContact = { disconnect: true };
  if (typeof patch.primaryContactId === "string" && patch.primaryContactId !== deal.primaryContactId) {
    data.primaryContact = { connect: { id: patch.primaryContactId } };
  }

  if (nextStage !== "lost" && deal.lostReason) data.lostReason = null;
  else if (patch.lostReason !== undefined) {
    const reason = patch.lostReason?.trim() || null;
    if (reason !== deal.lostReason) data.lostReason = reason;
  }

  if (Object.keys(data).length === 0) return { ok: true, dealId: deal.id };

  const updated = await prisma.deal.update({
    where: { id: deal.id },
    data,
    include: { owner: { select: { name: true } } },
  });

  if (updated.stage === "won") {
    // The engagement row is unused. OzLeadz delivery is a ClientAccount, promoted from a won deal.
    // GoHighLevel is out. No sync. SMS, dialer, calendars, and funnels are later in-house phases.
    await prisma.engagement.upsert({
      where: { dealId: updated.id },
      create: {
        dealId: updated.id,
        package: updated.packageIntent,
        stage: "audit",
      },
      update: { package: updated.packageIntent },
    });
  }

  const summary = describeChange(deal, updated, actor.name);
  if (summary) {
    await prisma.activity.create({
      data: {
        type: "note",
        body: summary,
        dealId: updated.id,
        companyId: updated.companyId,
        contactId: updated.primaryContactId,
        createdByUserId: actor.id,
      },
    });
  }

  return { ok: true, dealId: updated.id };
}

export async function addDealActivity(
  actor: User,
  dealId: string,
  input: { type: ComposerType; body: string },
): Promise<Ok<{ activityId: string }> | Fail> {
  const deal = await prisma.deal.findUnique({ where: { id: dealId } });
  if (!deal) return fail(404, "Deal not found.");
  const activity = await prisma.activity.create({
    data: {
      type: input.type,
      body: input.body.trim(),
      dealId: deal.id,
      companyId: deal.companyId,
      contactId: deal.primaryContactId,
      createdByUserId: actor.id,
    },
  });
  await prisma.deal.update({
    where: { id: deal.id },
    data: { nextStep: deal.nextStep },
  });
  return { ok: true, activityId: activity.id };
}

export async function updateCompanyNotes(id: string, notes: string): Promise<Ok<{ companyId: string }> | Fail> {
  const company = await prisma.company.findUnique({ where: { id }, select: { id: true } });
  if (!company) return fail(404, "Company not found.");
  await prisma.company.update({
    where: { id },
    data: { notes: notes.trim() || null },
  });
  return { ok: true, companyId: id };
}
