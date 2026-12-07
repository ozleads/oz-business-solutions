import type { Metadata } from "next";
import Link from "next/link";
import { CostForm } from "@/components/CostForm";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDay } from "@/lib/format";
import { formatMicros } from "@/lib/signal-house";

export const metadata: Metadata = { title: "Costs" };

export default async function CostsPage() {
  await requireStaff("costs");
  const configured = Boolean(process.env.SIGNAL_HOUSE_API_KEY);
  const accounts = await prisma.clientAccount.findMany({
    orderBy: { companyName: "asc" },
    include: { snapshots: { orderBy: { pulledAt: "desc" }, take: 5 } },
  });

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Costs</h1>
          <p>
            {configured
              ? "Pull Signal House wallet debits by campaign, or enter a snapshot."
              : "Signal House is not configured. Enter a snapshot to record cost per lead."}
          </p>
        </div>
      </header>
      {accounts.map((account) => (
        <section className="section" key={account.id}>
          <h2>
            <Link href={`/staff/clients/${account.id}`}>{account.companyName}</Link>
          </h2>
          <p className="muted">
            Campaign {account.signalHouseCampaignId || "not set"} · Group {account.signalHouseGroupId || "not set"}
          </p>
          <CostForm clientId={account.id} configured={configured && Boolean(account.signalHouseCampaignId && account.signalHouseGroupId)} />
          {account.snapshots.length === 0 ? <p className="muted">No snapshots yet.</p> : null}
          {account.snapshots.length > 0 ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Period</th>
                    <th>Messages</th>
                    <th>Fees</th>
                    <th>Leads</th>
                    <th>CPL</th>
                  </tr>
                </thead>
                <tbody>
                  {account.snapshots.map((snapshot) => (
                    <tr key={snapshot.id}>
                      <td>
                        {formatDay(snapshot.periodStart)} – {formatDay(snapshot.periodEnd)}
                      </td>
                      <td>{formatMicros(snapshot.messageSpendMicros)}</td>
                      <td>{formatMicros(snapshot.feeMicros)}</td>
                      <td>{snapshot.leadCount}</td>
                      <td>{formatMicros(snapshot.cplMicros)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      ))}
    </>
  );
}
