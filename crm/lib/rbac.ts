import type { Role } from "@/lib/labels";

export type Permission = "desk" | "clients" | "billing" | "leads" | "costs" | "notes" | "staff" | "signal" | "outreach" | "campaigns";

const MATRIX: Record<Role, Permission[]> = {
  admin: ["desk", "clients", "billing", "leads", "costs", "notes", "staff", "signal", "outreach", "campaigns"],
  closer: ["clients", "billing", "notes", "outreach", "campaigns"],
  setter: ["leads", "outreach"],
  ops: ["clients", "costs", "signal", "outreach"],
};

export function can(role: string, permission: Permission): boolean {
  const list = MATRIX[role as Role];
  return Boolean(list?.includes(permission));
}

export function homeFor(role: string): string {
  if (can(role, "desk")) return "/staff";
  if (can(role, "outreach")) return "/staff/contractors/campaigns";
  if (can(role, "leads") && !can(role, "clients")) return "/staff/leads";
  if (can(role, "costs") && !can(role, "billing")) return "/staff/costs";
  if (can(role, "clients")) return "/staff/clients";
  return "/staff";
}

export type NavLink = { href: string; label: string };
export type NavGroup = { id: string; label: string; href?: string; children?: NavLink[] };

const BUCKETS = [
  { slug: "campaigns", label: "Campaigns" },
  { slug: "no-reply", label: "No reply" },
  { slug: "yes", label: "Yes" },
  { slug: "suppressed", label: "Suppressed" },
  { slug: "other", label: "Other" },
];

function buckets(base: string): NavLink[] {
  return BUCKETS.map((bucket) => ({ href: `${base}/${bucket.slug}`, label: bucket.label }));
}

export function navTree(role: string): NavGroup[] {
  const groups: NavGroup[] = [];
  if (can(role, "outreach")) {
    groups.push({ id: "contractors", label: "Contractors", children: buckets("/staff/contractors") });
    groups.push({ id: "homeowners", label: "Homeowners", children: buckets("/staff/homeowners") });
  }
  if (can(role, "clients")) groups.push({ id: "clients", label: "Clients", href: "/staff/clients" });
  if (can(role, "leads") && !can(role, "clients")) groups.push({ id: "leads", label: "Leads", href: "/staff/leads" });
  if (can(role, "costs")) groups.push({ id: "costs", label: "Costs", href: "/staff/costs" });
  if (can(role, "staff")) groups.push({ id: "settings", label: "Settings", href: "/staff/settings" });
  if (can(role, "desk")) {
    groups.push({
      id: "sales",
      label: "Sales",
      children: [
        { href: "/staff/pipeline", label: "Pipeline" },
        { href: "/staff/companies", label: "Companies" },
      ],
    });
  }
  return groups;
}
