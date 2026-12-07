import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OutreachScreen } from "@/components/OutreachScreen";
import { requireStaff } from "@/lib/auth";
import { can } from "@/lib/rbac";

const SECTIONS = ["campaigns", "no-reply", "yes", "suppressed", "other"] as const;

export const metadata: Metadata = { title: "Contractors" };

export default async function ContractorsSection({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { section } = await params;
  if (!SECTIONS.includes(section as (typeof SECTIONS)[number])) notFound();
  const user = await requireStaff("outreach");
  const query = await searchParams;
  return (
    <OutreachScreen
      side="b2b"
      tab={section}
      query={query.q ?? ""}
      canManage={can(user.role, "campaigns")}
      canOverride={can(user.role, "staff")}
    />
  );
}
