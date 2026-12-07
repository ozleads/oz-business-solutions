import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { absolute: "Oz Leads" },
  description: "Today’s leads from Oz Leads.",
  applicationName: "Oz Leads",
  appleWebApp: { capable: true, title: "Oz Leads", statusBarStyle: "default" },
};

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return children;
}
