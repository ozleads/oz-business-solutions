import { BottomNav } from "@/components/BottomNav";
import { LogoutButton } from "@/components/LogoutButton";
import { Monogram } from "@/components/Monogram";
import { Nav } from "@/components/Nav";
import { ROLE_LABEL, type Role } from "@/lib/labels";
import { navFor } from "@/lib/rbac";

export function AppShell({
  user,
  children,
}: {
  user: { name: string; email: string; role: Role; department: string };
  children: React.ReactNode;
}) {
  return (
    <div className="app">
      <aside className="sidebar">
        <a className="brand" href="/">
          <Monogram />
          <span>
            <strong>SAM</strong>
            <small>Oz Leads</small>
          </span>
        </a>
        <Nav links={navFor(user.role)} />
        <div className="sidebar__user">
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
        <a className="skip" href="#content">
          Skip to content
        </a>
        <div id="content">{children}</div>
      </div>
      <BottomNav links={navFor(user.role)} />
    </div>
  );
}
