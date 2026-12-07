import type { Metadata } from "next";
import { PortalFrame } from "@/components/PortalFrame";
import { PortalBoard } from "@/components/PortalBoard";
import { requirePortalUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { addDays, startOfZonedDay } from "@/lib/day";
import { isEntitled } from "@/lib/entitlement";
import { deliverDueLeads } from "@/lib/leads";
import type { LeadStatus } from "@/lib/labels";

export const metadata: Metadata = { title: { absolute: "Today — Oz Leads" } };
export const dynamic = "force-dynamic";

export default async function PortalPage() {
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

  return (
    <PortalFrame companyName={`${account.companyName} · ${leads.length} of ${account.dailyLeadCap} today`}>
      <h1>Today</h1>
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
    </PortalFrame>
  );
}
