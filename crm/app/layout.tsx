import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "OZ CRM",
    template: "%s — OZ CRM",
  },
  description: "Internal desk for OZ Business Solutions leads and deals.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0B1220",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
