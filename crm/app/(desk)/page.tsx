import type { Metadata } from "next";
import Link from "next/link";
import { TakeLeadButton } from "@/components/TakeLeadButton";
import { Timeline, type TimelineItem } from "@/components/Timeline";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatMoney, formatWhen } from "@/lib/format";
import { OPEN_STAGES, PACKAGE_LABEL, STAGE_LABEL, type ActivityType } from "@/lib/labels";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage() {
  const user = await requireStaff("desk");
  const [mine, unassigned, recent] = await Promise.all([
    prisma.deal.findMany({
      where: { ownerUserId: user.id, stage: { in: OPEN_STAGES } },
      include: { company: true, primaryContact: true },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.deal.findMany({
      where: { ownerUserId: null, stage: "new_lead" },
      include: { company: true, primaryContact: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.activity.findMany({
      orderBy: { createdAt: "desc" },
      take: 12,
      include: {
        createdBy: { select: { name: true } },
        company: { select: { id: true, name: true } },
        contact: { select: { id: true, name: true } },
      },
    }),
  ]);

  const items: TimelineItem[] = recent.map((item) => ({
    id: item.id,
    type: item.type as ActivityType,
    body: item.body,
    createdAt: item.createdAt,
    createdByName: item.createdBy?.name ?? null,
    company: item.company,
    contact: item.contact,
    dealId: item.dealId,
  }));

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Home</h1>
          <p>
            {user.name} · {user.department.label}. Open work assigned to you, leads nobody owns yet, and what just happened.
          </p>
        </div>
      </header>

      <section className="section">
        <h2>My open deals</h2>
        {mine.length === 0 ? (
          <p className="muted">Nothing is assigned to you right now.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Contact</th>
                  <th>Stage</th>
                  <th>Package</th>
                  <th>Value</th>
                  <th>Next step</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {mine.map((deal) => (
                  <tr key={deal.id}>
                    <td>
                      <Link href={`/deals/${deal.id}`}>{deal.company.name}</Link>
                      <div className="muted">{deal.company.region}</div>
                    </td>
                    <td>
                      {deal.primaryContact ? (
                        <Link href={`/contacts/${deal.primaryContact.id}`}>{deal.primaryContact.name}</Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>{STAGE_LABEL[deal.stage]}</td>
                    <td>{PACKAGE_LABEL[deal.packageIntent]}</td>
                    <td>{deal.valueCents ? formatMoney(deal.valueCents) : "—"}</td>
                    <td>{deal.nextStep ?? "—"}</td>
                    <td>{formatWhen(deal.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="section">
        <h2>Unassigned new leads</h2>
        {unassigned.length === 0 ? (
          <p className="muted">Every new lead has an owner.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Contact</th>
                  <th>Region</th>
                  <th>Package</th>
                  <th>Next step</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {unassigned.map((deal) => (
                  <tr key={deal.id}>
                    <td>
                      <Link href={`/deals/${deal.id}`}>{deal.company.name}</Link>
                    </td>
                    <td>
                      {deal.primaryContact ? (
                        <Link href={`/contacts/${deal.primaryContact.id}`}>{deal.primaryContact.name}</Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>{deal.company.region}</td>
                    <td>{PACKAGE_LABEL[deal.packageIntent]}</td>
                    <td>{deal.nextStep ?? "—"}</td>
                    <td>
                      <TakeLeadButton dealId={deal.id} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="section">
        <h2>Recent activity</h2>
        <Timeline items={items} showLinks />
      </section>
    </>
  );
}
