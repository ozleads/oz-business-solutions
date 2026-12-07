import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { homeFor } from "@/lib/rbac";
import { StaffLoginForm } from "./StaffLoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function StaffLoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  const query = await searchParams;
  return (
    <main className="login-screen">
      <div className="login-card">
        <p className="sam-word">SAM</p>
        <h1>Sign in</h1>
        <p className="lede">Sign in as hqzteam@pm.me. The first time, the password you type is saved.</p>
        <StaffLoginForm defaultEmail="hqzteam@pm.me" initialError={query.error ? "That email and password did not match." : null} />
      </div>
    </main>
  );
}
