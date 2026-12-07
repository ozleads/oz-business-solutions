import type { Metadata } from "next";
import { PortalFrame } from "@/components/PortalFrame";
import { requirePortalUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { startOfZonedDay } from "@/lib/day";
import { isEntitled } from "@/lib/entitlement";

export const metadata: Metadata = { title: { absolute: "History — Oz Leads" } };
export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  const user = await requirePortalUser();
  const account = user.clientAccount;
  if (!isEntitled(account)) {
    return (
      <PortalFrame companyName={account.companyName}>
        <div className="locked">
          <h1>Access is not active</h1>
          <p>This account is not open. Ask Oz Leads to check the plan and billing.</p>
        </div>
      </PortalFrame>
    );
  }
  const start = startOfZonedDay(account.timezone);
  const leads = await prisma.lead.findMany({
    where: {
      clientAccountId: account.id,
      status: { in: ["delivered", "viewed", "contacted"] },
      deliveredAt: { lt: start },
    },
    orderBy: { deliveredAt: "desc" },
    take: 60,
  });
  return (
    <PortalFrame companyName={account.companyName}>
      <h1>History</h1>
      {leads.length === 0 ? <p>No earlier leads.</p> : null}
      <ul className="plain-list">
        {leads.map((lead) => (
          <li key={lead.id}>
            {lead.fullName}
            {lead.phone ? ` · ${lead.phone}` : ""}
            {lead.city ? ` · ${lead.city}` : ""}
          </li>
        ))}
      </ul>
    </PortalFrame>
  );
}
