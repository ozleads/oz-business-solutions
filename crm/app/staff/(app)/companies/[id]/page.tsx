import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NotesForm } from "@/components/NotesForm";
import { requireStaff } from "@/lib/auth";
import { Timeline, type TimelineItem } from "@/components/Timeline";
import { prisma } from "@/lib/db";
import { PACKAGE_LABEL, REGION_LABEL, STAGE_LABEL, type ActivityType } from "@/lib/labels";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const company = await prisma.company.findUnique({ where: { id }, select: { name: true } });
  return { title: company?.name ?? "Company" };
}

export default async function CompanyPage({ params }: Params) {
  await requireStaff("desk");
  const { id } = await params;
  const company = await prisma.company.findUnique({
    where: { id },
    include: {
      contacts: { orderBy: { name: "asc" } },
      deals: { include: { owner: { select: { name: true } } }, orderBy: { updatedAt: "desc" } },
      activities: {
        orderBy: { createdAt: "desc" },
        include: { createdBy: { select: { name: true } }, contact: { select: { id: true, name: true } } },
      },
    },
  });
  if (!company) notFound();

  const items: TimelineItem[] = company.activities.map((item) => ({
    id: item.id,
    type: item.type as ActivityType,
    body: item.body,
    createdAt: item.createdAt,
    createdByName: item.createdBy?.name ?? null,
    contact: item.contact,
    dealId: item.dealId,
  }));

  return (
    <>
      <header className="page-head">
        <div>
          <p className="crumbs">
            <Link href="/staff/companies">Companies</Link>
          </p>
          <h1>{company.name}</h1>
          <p>
            {REGION_LABEL[company.region]}
            {company.industry ? ` · ${company.industry}` : ""}
          </p>
        </div>
      </header>
      <div className="split">
        <div className="stack">
          <dl className="facts">
            <dt>Website</dt>
            <dd>
              {company.website ? (
                <a href={company.website} rel="noreferrer">
                  {company.website.replace(/^https?:\/\//, "")}
                </a>
              ) : (
                "—"
              )}
            </dd>
            <dt>Region</dt>
            <dd>{REGION_LABEL[company.region]}</dd>
          </dl>
          <NotesForm companyId={company.id} notes={company.notes ?? ""} />
          <section>
            <h2>Contacts</h2>
            {company.contacts.length === 0 ? (
              <p className="muted">No contacts yet.</p>
            ) : (
              <ul className="plain-list">
                {company.contacts.map((contact) => (
                  <li key={contact.id}>
                    <Link href={`/contacts/${contact.id}`}>{contact.name}</Link>
                    <span className="muted">{contact.role ? ` · ${contact.role}` : ""}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section>
            <h2>Deals</h2>
            {company.deals.length === 0 ? (
              <p className="muted">No deals yet.</p>
            ) : (
              <ul className="plain-list">
                {company.deals.map((deal) => (
                  <li key={deal.id}>
                    <Link href={`/deals/${deal.id}`}>
                      {PACKAGE_LABEL[deal.packageIntent]} · {STAGE_LABEL[deal.stage]}
                    </Link>
                    <span className="muted"> · {deal.owner?.name ?? "Unassigned"}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <section>
          <h2>Timeline</h2>
          <Timeline items={items} />
        </section>
      </div>
    </>
  );
}
