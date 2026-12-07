import type { Metadata } from "next";
import { PortalBoard, PortalLogout } from "@/components/PortalBoard";
import { requirePortalUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { addDays, startOfZonedDay } from "@/lib/day";
import { isEntitled } from "@/lib/entitlement";
import { deliverDueLeads } from "@/lib/leads";
import type { LeadStatus } from "@/lib/labels";

export const metadata: Metadata = { title: "Today’s leads" };
export const dynamic = "force-dynamic";

export default async function PortalPage() {
  const user = await requirePortalUser();
  const account = user.clientAccount;
  if (!isEntitled(account)) {
    return (
      <main className="portal">
        <header className="portal-bar">
          <strong>OzLeadz</strong>
          <span>{account.companyName}</span>
          <PortalLogout />
        </header>
        <div className="locked">
          <h1>Access is not active</h1>
          <p>Your OzLeadz account is not open. Ask OZ to check the plan and billing.</p>
        </div>
      </main>
    );
  }

  await deliverDueLeads(account);
  const start = startOfZonedDay(account.timezone);
  const leads = await prisma.lead.findMany({
    where: {
      clientAccountId: account.id,
      status: { in: ["delivered", "viewed", "contacted"] },
      deliveredAt: { gte: start, lt: addDays(start, 1) },
    },
    orderBy: { deliveredAt: "asc" },
  });
  const history = await prisma.lead.findMany({
    where: {
      clientAccountId: account.id,
      status: { in: ["delivered", "viewed", "contacted"] },
      deliveredAt: { lt: start },
    },
    orderBy: { deliveredAt: "desc" },
    take: 30,
  });

  return (
    <main className="portal">
      <header className="portal-bar">
        <strong>OzLeadz</strong>
        <span>
          {account.companyName} · {leads.length} of {account.dailyLeadCap} today
        </span>
        <PortalLogout />
      </header>
      <h1>Today’s leads</h1>
      <PortalBoard
        leads={leads.map((lead) => ({
          id: lead.id,
          fullName: lead.fullName,
          phone: lead.phone ?? "",
          email: lead.email ?? "",
          city: lead.city ?? "",
          state: lead.state ?? "",
          status: lead.status as LeadStatus,
        }))}
      />
      {history.length > 0 ? (
        <section>
          <h2>Earlier</h2>
          <ul className="plain-list">
            {history.map((lead) => (
              <li key={lead.id}>
                {lead.fullName}
                {lead.phone ? ` · ${lead.phone}` : ""}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
