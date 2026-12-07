"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { NavGroup } from "@/lib/rbac";

export function Nav({ groups }: { groups: NavGroup[] }) {
  const path = usePathname();
  const [open, setOpen] = useState<Record<string, boolean>>({});

  return (
    <nav className="nav" aria-label="Primary">
      {groups.map((group) => {
        if (!group.children) {
          const active = path === group.href || (group.href ? path.startsWith(`${group.href}/`) : false);
          return (
            <Link key={group.id} href={group.href ?? "/staff"} className={active ? "is-active" : undefined} aria-current={active ? "page" : undefined}>
              {group.label}
            </Link>
          );
        }
        const childActive = group.children.some((child) => path === child.href || path.startsWith(`${child.href}/`));
        const expanded = open[group.id] ?? childActive;
        return (
          <div key={group.id} className="nav-group">
            <button type="button" aria-expanded={expanded} onClick={() => setOpen((current) => ({ ...current, [group.id]: !expanded }))}>
              {group.label}
            </button>
            {expanded ? (
              <ul className="nav-sub">
                {group.children.map((child) => {
                  const active = path === child.href;
                  return (
                    <li key={child.href}>
                      <Link href={child.href} className={active ? "is-active" : undefined} aria-current={active ? "page" : undefined}>
                        {child.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}
