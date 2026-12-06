import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActivityComposer } from "@/components/ActivityComposer";
import { DealEditor } from "@/components/DealEditor";
import { Timeline, type TimelineItem } from "@/components/Timeline";
import { prisma } from "@/lib/db";
import { REGION_LABEL, type ActivityType, type Stage } from "@/lib/labels";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const deal = await prisma.deal.findUnique({ where: { id }, include: { company: { select: { name: true } } } });
  return { title: deal ? `${deal.company.name} deal` : "Deal" };
}

export default async function DealPage({ params }: Params) {
  const { id } = await params;
  const [deal, owners] = await Promise.all([
    prisma.deal.findUnique({
      where: { id },
      include: {
        company: { include: { contacts: { orderBy: { name: "asc" } } } },
        primaryContact: true,
        owner: { select: { name: true } },
        engagement: true,
        activities: {
          orderBy: { createdAt: "desc" },
          include: { createdBy: { select: { name: true } }, contact: { select: { id: true, name: true } } },
        },
      },
    }),
    prisma.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!deal) notFound();

  const items: TimelineItem[] = deal.activities.map((item) => ({
    id: item.id,
    type: item.type as ActivityType,
    body: item.body,
    createdAt: item.createdAt,
    createdByName: item.createdBy?.name ?? null,
    contact: item.contact,
  }));

  return (
    <>
      <header className="page-head">
        <div>
          <p className="crumbs">
            <Link href="/pipeline">Pipeline</Link>
            {" / "}
            <Link href={`/companies/${deal.company.id}`}>{deal.company.name}</Link>
          </p>
          <h1>{deal.company.name}</h1>
          <p>
            {REGION_LABEL[deal.company.region]}
            {deal.company.industry ? ` · ${deal.company.industry}` : ""}
            {deal.owner ? ` · ${deal.owner.name}` : " · Unassigned"}
          </p>
        </div>
      </header>
      {deal.engagement ? (
        <p className="banner">
          Engagement stub · {deal.engagement.package} · stage {deal.engagement.stage}. The delivery workspace is Phase 2.
        </p>
      ) : null}
      <div className="split">
        <DealEditor
          deal={{
            id: deal.id,
            stage: deal.stage as Stage,
            packageIntent: deal.packageIntent,
            valueCents: deal.valueCents,
            ownerUserId: deal.ownerUserId,
            nextStep: deal.nextStep ?? "",
            lostReason: deal.lostReason ?? "",
            primaryContactId: deal.primaryContactId,
          }}
          owners={owners}
          contacts={deal.company.contacts.map((contact) => ({ id: contact.id, name: contact.name }))}
        />
        <section>
          <h2>Timeline</h2>
          <ActivityComposer dealId={deal.id} />
          <Timeline items={items} />
        </section>
      </div>
    </>
  );
}
