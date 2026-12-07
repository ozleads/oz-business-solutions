import type { Metadata } from "next";
import Link from "next/link";
import { NewClientForm } from "@/components/ClientForms";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isEntitled } from "@/lib/entitlement";
import { CLIENT_STATUS_LABEL, type ClientStatus } from "@/lib/labels";
import { can } from "@/lib/rbac";

export const metadata: Metadata = { title: "Clients" };

export default async function ClientsPage() {
  const user = await requireStaff("clients");
  const [accounts, owners] = await Promise.all([
    prisma.clientAccount.findMany({
      orderBy: { companyName: "asc" },
      include: { owner: { select: { name: true } } },
    }),
    prisma.user.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const canBill = can(user.role, "billing");

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Clients</h1>
          <p>OzLeadz accounts. Paying clients get a daily lead cap and a portal login.</p>
        </div>
      </header>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Company</th>
              <th>Status</th>
              <th>Cap</th>
              <th>Niche</th>
              <th>Owner</th>
              <th>Portal</th>
            </tr>
          </thead>
          <tbody>
            {accounts.map((account) => (
              <tr key={account.id}>
                <td>
                  <Link href={`/staff/clients/${account.id}`}>{account.companyName}</Link>
                  <div className="muted">{account.contactName}</div>
                </td>
                <td>{CLIENT_STATUS_LABEL[account.status as ClientStatus]}</td>
                <td>{account.dailyLeadCap}</td>
                <td>{account.niche}</td>
                <td>{account.owner?.name ?? "Unassigned"}</td>
                <td>{isEntitled(account) ? "Open" : "Closed"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {canBill ? (
        <section className="section">
          <h2>New client</h2>
          <NewClientForm owners={owners} />
        </section>
      ) : null}
    </>
  );
}
