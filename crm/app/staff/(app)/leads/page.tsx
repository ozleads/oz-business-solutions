import type { Metadata } from "next";
import { LeadDesk } from "@/components/LeadDesk";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { deliverDueLeads } from "@/lib/leads";
import type { LeadStatus } from "@/lib/labels";

export const metadata: Metadata = { title: "Leads" };

export default async function LeadsPage() {
  await requireStaff("leads");
  const accounts = await prisma.clientAccount.findMany({ orderBy: { companyName: "asc" } });
  for (const account of accounts) await deliverDueLeads(account);

  const [leads, clients] = await Promise.all([
    prisma.lead.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { clientAccount: { select: { companyName: true } } },
    }),
    prisma.clientAccount.findMany({ orderBy: { companyName: "asc" }, select: { id: true, companyName: true } }),
  ]);

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Leads</h1>
          <p>Queue, import, assign, or drop. Delivery runs up to each client’s daily cap.</p>
        </div>
      </header>
      <LeadDesk
        clients={clients}
        leads={leads.map((lead) => ({
          id: lead.id,
          fullName: lead.fullName,
          phone: lead.phone ?? "",
          email: lead.email ?? "",
          city: lead.city ?? "",
          state: lead.state ?? "",
          status: lead.status as LeadStatus,
          clientAccountId: lead.clientAccountId,
          companyName: lead.clientAccount.companyName,
        }))}
      />
    </>
  );
}
