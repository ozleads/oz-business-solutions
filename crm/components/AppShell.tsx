"use client";

import { useState } from "react";
import { LogoutButton } from "@/components/LogoutButton";
import { Nav } from "@/components/Nav";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ROLE_LABEL, type Role } from "@/lib/labels";
import { navTree } from "@/lib/rbac";

export function AppShell({
  user,
  children,
}: {
  user: { name: string; email: string; role: Role; department: string };
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const groups = navTree(user.role);

  return (
    <div className="app">
      {open ? <button className="scrim" type="button" aria-label="Close menu" onClick={() => setOpen(false)} /> : null}
      <aside className={open ? "sidebar is-open" : "sidebar"}>
        <a className="brand" href="/staff">
          <span>
            <strong>SAM</strong>
            <small>Oz Leads</small>
          </span>
        </a>
        <Nav groups={groups} />
        <div className="sidebar__user">
          <ThemeToggle />
          <p>
            <strong>{user.name}</strong>
            <span>
              {ROLE_LABEL[user.role]} · {user.department}
            </span>
          </p>
          <LogoutButton />
        </div>
      </aside>
      <div className="main">
        <div className="main-bar">
          <button className="menu-button" type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
            Menu
          </button>
          <a className="skip" href="#content">
            Skip to content
          </a>
        </div>
        <div id="content" onClick={() => setOpen(false)}>
          {children}
        </div>
      </div>
    </div>
  );
}
