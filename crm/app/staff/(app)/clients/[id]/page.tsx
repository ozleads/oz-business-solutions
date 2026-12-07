import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckoutButton, ClientEditor, NoteForm, PortalUserForm } from "@/components/ClientForms";
import { PortalPasswordForm } from "@/components/OutreachActions";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { deliverDueLeads } from "@/lib/leads";
import { isEntitled } from "@/lib/entitlement";
import { centsToDollars, formatMoney, formatWhen } from "@/lib/format";
import { CLIENT_STATUS_LABEL, LEAD_STATUS_LABEL, type ClientStatus, type LeadStatus } from "@/lib/labels";
import { can } from "@/lib/rbac";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const account = await prisma.clientAccount.findUnique({ where: { id }, select: { companyName: true } });
  return { title: account?.companyName ?? "Client" };
}

export default async function ClientPage({ params }: Params) {
  const user = await requireStaff("clients");
  const { id } = await params;
  const account = await prisma.clientAccount.findUnique({
    where: { id },
    include: {
      owner: { select: { name: true } },
      users: { orderBy: { name: "asc" } },
      company: { select: { id: true, name: true } },
    },
  });
  if (!account) notFound();
  await deliverDueLeads(account);

  const [owners, notes] = await Promise.all([
    prisma.user.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    can(user.role, "notes")
      ? prisma.staffNote.findMany({
          where: { clientAccountId: id },
          orderBy: { createdAt: "desc" },
          include: { createdBy: { select: { name: true } } },
        })
      : Promise.resolve([]),
  ]);
  const leads = await prisma.lead.findMany({ where: { clientAccountId: id }, orderBy: { createdAt: "desc" }, take: 30 });
  const canBill = can(user.role, "billing");
  const canSignal = can(user.role, "signal");

  return (
    <>
      <header className="page-head">
        <div>
          <p className="crumbs">
            <Link href="/staff/clients">Clients</Link>
          </p>
          <h1>{account.companyName}</h1>
          <p>
            {isEntitled(account) ? "Portal open" : "Portal closed"}
            {account.owner ? ` · ${account.owner.name}` : ""}
            {account.company ? (
              <>
                {" · "}
                <Link href={`/staff/companies/${account.company.id}`}>{account.company.name}</Link>
              </>
            ) : null}
          </p>
        </div>
      </header>
      <dl className="facts dossier">
        <dt>Status</dt>
        <dd>{CLIENT_STATUS_LABEL[account.status as ClientStatus]}</dd>
        <dt>Daily cap</dt>
        <dd>{account.dailyLeadCap}</dd>
        <dt>Geos</dt>
        <dd>{account.geos || "—"}</dd>
        <dt>Niche</dt>
        <dd>{account.niche || "—"}</dd>
        <dt>Entitlement</dt>
        <dd>{isEntitled(account) ? "Portal open" : "Portal closed"}{account.whopEntitled ? " · Whop entitled" : " · Whop flag off"}</dd>
        <dt>Price</dt>
        <dd>{account.priceCents ? formatMoney(account.priceCents) : "—"}</dd>
        <dt>Timezone</dt>
        <dd>{account.timezone}</dd>
        <dt>Campaign</dt>
        <dd>{account.signalHouseCampaignId || "—"}</dd>
      </dl>
      <div className="split">
        <ClientEditor
          canBill={canBill}
          canSignal={canSignal}
          owners={owners}
          client={{
            id: account.id,
            companyName: account.companyName,
            contactName: account.contactName,
            email: account.email,
            phone: account.phone ?? "",
            website: account.website ?? "",
            niche: account.niche,
            geos: account.geos,
            offerNotes: account.offerNotes ?? "",
            status: account.status as ClientStatus,
            dailyLeadCap: account.dailyLeadCap,
            timezone: account.timezone,
            price: account.priceCents ? centsToDollars(account.priceCents) : "",
            ownerUserId: account.ownerUserId ?? "",
            whopMemberId: account.whopMemberId ?? "",
            whopMembershipId: account.whopMembershipId ?? "",
            whopPlanVariantId: account.whopPlanVariantId ?? "",
            signalHouseCampaignId: account.signalHouseCampaignId ?? "",
            signalHouseBrandId: account.signalHouseBrandId ?? "",
            signalHouseGroupId: account.signalHouseGroupId ?? "",
          }}
        />
        <div className="stack">
          {canBill ? (
            <section>
              <h2>Billing</h2>
              <CheckoutButton clientId={account.id} />
              <h2>Portal logins</h2>
              {account.users.length === 0 ? <p className="muted">No portal login yet.</p> : null}
              <ul>
                {account.users.map((login) => (
                  <li key={login.id}>
                    {login.name} · {login.email}
                    {login.isActive ? "" : " · off"}
                    <PortalPasswordForm clientId={account.id} userId={login.id} />
                  </li>
                ))}
              </ul>
              <PortalUserForm clientId={account.id} />
            </section>
          ) : null}
          {can(user.role, "notes") ? (
            <section>
              <h2>Staff notes</h2>
              <p className="muted">Clients never see these.</p>
              <NoteForm clientId={account.id} />
              <ul className="timeline">
                {notes.map((note) => (
                  <li key={note.id}>
                    <p>{note.body}</p>
                    <p className="muted">
                      {note.createdBy.name} · {formatWhen(note.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <section>
            <h2>Recent leads</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {leads.map((lead) => (
                    <tr key={lead.id}>
                      <td>{lead.fullName}</td>
                      <td>{LEAD_STATUS_LABEL[lead.status as LeadStatus]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
