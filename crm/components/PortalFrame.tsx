import Link from "next/link";
import { PortalLogout } from "@/components/PortalBoard";

export function PortalFrame({
  companyName,
  children,
}: {
  companyName: string;
  children: React.ReactNode;
}) {
  return (
    <main className="portal">
      <header className="portal-bar">
        <strong>Oz Leads</strong>
        <span>{companyName}</span>
        <PortalLogout />
      </header>
      <nav className="portal-nav" aria-label="Oz Leads">
        <Link href="/portal">Today</Link>
        <Link href="/portal/history">History</Link>
        <Link href="/portal/account">Account</Link>
      </nav>
      {children}
    </main>
  );
}
