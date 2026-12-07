import type { Metadata } from "next";
import { PortalLoginForm } from "./PortalLoginForm";

export const metadata: Metadata = { title: { absolute: "Sign in — Oz Leads" } };

export default function PortalLoginPage() {
  return (
    <main className="login-screen">
      <div className="login-card">
        <p className="eyebrow">Oz Leads</p>
        <h1>Sign in</h1>
        <p className="lede">Today’s leads for your account.</p>
        <PortalLoginForm />
      </div>
    </main>
  );
}
