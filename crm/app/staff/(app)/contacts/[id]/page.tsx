import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Timeline, type TimelineItem } from "@/components/Timeline";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { telHref } from "@/lib/format";
import { PACKAGE_LABEL, STAGE_LABEL, type ActivityType } from "@/lib/labels";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const contact = await prisma.contact.findUnique({ where: { id }, select: { name: true } });
  return { title: contact?.name ?? "Contact" };
}

export default async function ContactPage({ params }: Params) {
  await requireStaff("desk");
  const { id } = await params;
  const [contact, departments] = await Promise.all([
    prisma.contact.findUnique({
      where: { id },
      include: {
        company: true,
        primaryOnDeals: { orderBy: { updatedAt: "desc" }, include: { owner: { select: { name: true } } } },
        activities: {
          orderBy: { createdAt: "desc" },
          include: { createdBy: { select: { name: true } } },
        },
      },
    }),
    prisma.department.findMany(),
  ]);
  if (!contact) notFound();

  const interest = departments.find((department) => department.id === contact.departmentInterest)?.label ?? contact.departmentInterest;
  const items: TimelineItem[] = contact.activities.map((item) => ({
    id: item.id,
    type: item.type as ActivityType,
    body: item.body,
    createdAt: item.createdAt,
    createdByName: item.createdBy?.name ?? null,
    dealId: item.dealId,
  }));

  return (
    <>
      <header className="page-head">
        <div>
          <p className="crumbs">
            <Link href={`/staff/companies/${contact.company.id}`}>{contact.company.name}</Link>
          </p>
          <h1>{contact.name}</h1>
          <p>{contact.role ?? "Contact"}</p>
        </div>
      </header>
      <div className="split">
        <dl className="facts">
          <dt>Company</dt>
          <dd>
            <Link href={`/staff/companies/${contact.company.id}`}>{contact.company.name}</Link>
          </dd>
          <dt>Email</dt>
          <dd>{contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : "—"}</dd>
          <dt>Phone</dt>
          <dd>{contact.phone ? <a href={telHref(contact.phone)}>{contact.phone}</a> : "—"}</dd>
          <dt>Source</dt>
          <dd>{contact.source ?? "—"}</dd>
          <dt>Interest</dt>
          <dd>{interest ?? "—"}</dd>
          <dt>Deals</dt>
          <dd>
            {contact.primaryOnDeals.length === 0 ? (
              "—"
            ) : (
              <ul className="plain-list">
                {contact.primaryOnDeals.map((deal) => (
                  <li key={deal.id}>
                    <Link href={`/deals/${deal.id}`}>
                      {PACKAGE_LABEL[deal.packageIntent]} · {STAGE_LABEL[deal.stage]}
                    </Link>
                    <span className="muted"> · {deal.owner?.name ?? "Unassigned"}</span>
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </dl>
        <section>
          <h2>Timeline</h2>
          <Timeline items={items} />
        </section>
      </div>
    </>
  );
}
