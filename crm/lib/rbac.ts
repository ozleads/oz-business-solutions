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
  if (can(role, "desk")) return "/";
  if (can(role, "outreach")) return "/contractors";
  if (can(role, "leads") && !can(role, "clients")) return "/leads";
  if (can(role, "costs") && !can(role, "billing")) return "/costs";
  if (can(role, "clients")) return "/clients";
  return "/";
}

export function navFor(role: string): { href: string; label: string }[] {
  const links: { href: string; label: string; ok: boolean }[] = [
    { href: "/contractors", label: "Contractors", ok: can(role, "outreach") },
    { href: "/homeowners", label: "Homeowners", ok: can(role, "outreach") },
    { href: "/", label: "Home", ok: can(role, "desk") },
    { href: "/pipeline", label: "Pipeline", ok: can(role, "desk") },
    { href: "/companies", label: "Companies", ok: can(role, "desk") },
    { href: "/clients", label: "Clients", ok: can(role, "clients") },
    { href: "/leads", label: "Leads", ok: can(role, "leads") },
    { href: "/costs", label: "Costs", ok: can(role, "costs") },
    { href: "/settings", label: "Settings", ok: can(role, "staff") },
  ];
  return links.filter((link) => link.ok).map(({ href, label }) => ({ href, label }));
}
