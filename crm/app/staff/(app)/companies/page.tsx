import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { OPEN_STAGES, REGION_LABEL } from "@/lib/labels";

export const metadata: Metadata = { title: "Companies" };

export default async function CompaniesPage() {
  await requireStaff("desk");
  const companies = await prisma.company.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: { select: { contacts: true } },
      deals: { where: { stage: { in: OPEN_STAGES } }, select: { id: true } },
    },
  });

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Companies</h1>
          <p>Accounts behind the deals. Open one for contacts, notes, and the timeline.</p>
        </div>
      </header>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Region</th>
              <th>Industry</th>
              <th>Contacts</th>
              <th>Open deals</th>
            </tr>
          </thead>
          <tbody>
            {companies.map((company) => (
              <tr key={company.id}>
                <td>
                  <Link href={`/staff/companies/${company.id}`}>{company.name}</Link>
                </td>
                <td>{REGION_LABEL[company.region]}</td>
                <td>{company.industry ?? "—"}</td>
                <td>{company._count.contacts}</td>
                <td>{company.deals.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
