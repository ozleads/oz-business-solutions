import type { Metadata } from "next";
import { OutreachScreen } from "@/components/OutreachScreen";
import { requireStaff } from "@/lib/auth";
import { can } from "@/lib/rbac";

export const metadata: Metadata = { title: "Homeowners" };

export default async function HomeownersPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const user = await requireStaff("outreach");
  const query = await searchParams;
  return (
    <OutreachScreen
      side="b2c"
      tab={query.tab ?? "campaigns"}
      query={query.q ?? ""}
      canManage={can(user.role, "campaigns")}
      canOverride={can(user.role, "staff")}
    />
  );
}
