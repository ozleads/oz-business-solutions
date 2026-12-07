import type { Metadata } from "next";
import Link from "next/link";
import { TakeLeadButton } from "@/components/TakeLeadButton";
import { Timeline, type TimelineItem } from "@/components/Timeline";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { addDays, startOfZonedDay } from "@/lib/day";
import { isEntitled } from "@/lib/entitlement";
import { formatMoney, formatWhen } from "@/lib/format";
import { CLIENT_STATUS_LABEL, OPEN_STAGES, PACKAGE_LABEL, ROLE_LABEL, STAGE_LABEL, type ActivityType, type ClientStatus, type Role } from "@/lib/labels";
import { deliverDueLeads } from "@/lib/leads";
import { can } from "@/lib/rbac";
import { formatMicros } from "@/lib/signal-house";

export const metadata: Metadata = { title: "Home" };

const HIGH_CPL = 20_000_000n;

export default async function HomePage() {
  const user = await requireUser();
  const role = user.role as Role;
  const seeClients = can(role, "clients") || can(role, "leads");
  const seeDesk = can(role, "desk");
  const seeCosts = can(role, "costs");

  const accounts = seeClients
    ? await prisma.clientAccount.findMany({ orderBy: { companyName: "asc" } })
    : [];
  if (accounts.length > 0) {
    await Promise.all(accounts.map((account) => deliverDueLeads(account)));
  }

  const drops = await Promise.all(
    accounts.map(async (account) => {
      const start = startOfZonedDay(account.timezone);
      const [delivered, queued] = await Promise.all([
        prisma.lead.count({
          where: {
            clientAccountId: account.id,
            status: { in: ["delivered", "viewed", "contacted"] },
            deliveredAt: { gte: start, lt: addDays(start, 1) },
          },
        }),
        prisma.lead.count({ where: { clientAccountId: account.id, status: "queued" } }),
      ]);
      return { account, delivered, queued };
    }),
  );

  const attention = drops.filter(({ account }) => {
    if (account.status !== "active") return true;
    if (!isEntitled(account)) return true;
    if (account.dailyLeadCap < 1) return true;
    return false;
  });

  const snapshots = seeCosts
    ? await prisma.campaignCostSnapshot.findMany({
        orderBy: { pulledAt: "desc" },
        include: { clientAccount: { select: { id: true, companyName: true } } },
      })
    : [];
  const latestByClient = new Map<string, (typeof snapshots)[number]>();
  for (const snapshot of snapshots) {
    if (!latestByClient.has(snapshot.clientAccountId)) latestByClient.set(snapshot.clientAccountId, snapshot);
  }
  const cplWarnings = accounts
    .filter((account) => account.status === "active")
    .flatMap((account) => {
      const snapshot = latestByClient.get(account.id);
      if (!snapshot) return [{ id: account.id, name: account.companyName, detail: "No cost snapshot" }];
      if (snapshot.cplMicros > HIGH_CPL) {
        return [{ id: account.id, name: account.companyName, detail: `${formatMicros(snapshot.cplMicros)} per lead` }];
      }
      return [];
    });

  const stages = seeDesk ? await prisma.deal.groupBy({ by: ["stage"], _count: true }) : [];
  const [mine, unassigned, recent] = seeDesk
    ? await Promise.all([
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
      ])
    : [[], [], []];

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
          <p className="eyebrow">SAM</p>
          <h1>Today</h1>
          <p>
            {user.name} · {ROLE_LABEL[role]}. Lead drops, accounts that need a look, and the sales board.
          </p>
        </div>
      </header>

      {seeClients ? (
        <section className="section">
          <h2>Lead drops</h2>
          {drops.length === 0 ? (
            <p className="muted">No clients yet.</p>
          ) : (
            <div className="stats">
              {drops.map(({ account, delivered, queued }) => {
                const inner = (
                  <>
                    <strong>
                      {delivered}
                      <span> / {account.dailyLeadCap}</span>
                    </strong>
                    <span>{account.companyName}</span>
                    <span className="muted">{queued} queued</span>
                  </>
                );
                return can(role, "clients") ? (
                  <Link key={account.id} className="stat" href={`/staff/clients/${account.id}`}>
                    {inner}
                  </Link>
                ) : (
                  <div key={account.id} className="stat">
                    {inner}
                  </div>
                );
              })}
            </div>
          )}
          {can(role, "leads") ? (
            <p>
              <Link className="btn" href="/staff/leads">
                Drop or assign leads
              </Link>
            </p>
          ) : null}
        </section>
      ) : null}

      {can(role, "clients") ? (
        <section className="section">
          <h2>Needs attention</h2>
          {attention.length === 0 ? (
            <p className="muted">Every client is active and entitled.</p>
          ) : (
            <ul className="attention">
              {attention.map(({ account }) => {
                const reason =
                  account.status !== "active"
                    ? CLIENT_STATUS_LABEL[account.status as ClientStatus]
                    : account.dailyLeadCap < 1
                      ? "No daily cap"
                      : "Portal closed";
                return (
                  <li key={account.id}>
                    <Link href={`/staff/clients/${account.id}`}>
                      {account.companyName}
                      <span className="muted">{reason}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      {seeDesk ? (
        <section className="section">
          <h2>Pipeline</h2>
          <div className="stats">
            {stages.map((row) => (
              <Link key={row.stage} className="stat" href="/staff/pipeline">
                <strong>{row._count}</strong>
                <span>{STAGE_LABEL[row.stage]}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {seeCosts ? (
        <section className="section">
          <h2>Cost per lead</h2>
          {cplWarnings.length === 0 ? (
            <p className="muted">No missing snapshots, and none are above $20.</p>
          ) : (
            <ul className="attention">
              {cplWarnings.map((warning) => (
                <li key={warning.id}>
                  <Link href="/staff/costs">
                    {warning.name}
                    <span className="muted">{warning.detail}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {latestByClient.size > 0 ? (
            <p className="muted">
              Latest:{" "}
              {[...latestByClient.values()]
                .map((snapshot) => `${snapshot.clientAccount.companyName} ${formatMicros(snapshot.cplMicros)}`)
                .join(" · ")}
            </p>
          ) : null}
        </section>
      ) : null}

      {can(role, "clients") ? (
        <section className="section">
          <h2>Whop</h2>
          {accounts.length === 0 ? (
            <p className="muted">No clients yet.</p>
          ) : (
            <ul className="attention">
              {accounts.map((account) => (
                <li key={account.id}>
                  <Link href={`/staff/clients/${account.id}`}>
                    {account.companyName}
                    <span className="muted">{account.whopEntitled ? "Entitled" : "Not entitled"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {seeDesk ? (
        <>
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
      ) : null}
    </>
  );
}
