import type { Metadata } from "next";
import { PortalLoginForm } from "./PortalLoginForm";

export const metadata: Metadata = { title: "OzLeadz sign in" };

export default function PortalLoginPage() {
  return (
    <main className="login-screen">
      <div className="login-card">
        <p className="eyebrow">OzLeadz</p>
        <h1>Client sign in</h1>
        <p className="lede">Today’s leads for your account. This is not the staff desk.</p>
        <PortalLoginForm />
      </div>
    </main>
  );
}
