import type { Metadata } from "next";
import { PortalFrame } from "@/components/PortalFrame";
import { requirePortalUser } from "@/lib/auth";
import { isEntitled } from "@/lib/entitlement";

export const metadata: Metadata = { title: { absolute: "Account — Oz Leads" } };
export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await requirePortalUser();
  const account = user.clientAccount;
  return (
    <PortalFrame companyName={account.companyName}>
      <h1>Account</h1>
      <dl className="account-facts">
        <div>
          <dt>Company</dt>
          <dd>{account.companyName}</dd>
        </div>
        <div>
          <dt>Contact</dt>
          <dd>{account.contactName}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>{user.email}</dd>
        </div>
        <div>
          <dt>Work</dt>
          <dd>{account.niche}</dd>
        </div>
        <div>
          <dt>Areas</dt>
          <dd>{account.geos || "—"}</dd>
        </div>
        <div>
          <dt>Daily cap</dt>
          <dd>{account.dailyLeadCap}</dd>
        </div>
        <div>
          <dt>Access</dt>
          <dd>{isEntitled(account) ? "Open" : "Not open"}</dd>
        </div>
      </dl>
    </PortalFrame>
  );
}
