import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; as?: string }> }) {
  const query = await searchParams;
  const mode = query.as === "client" ? "client" : "staff";
  return (
    <main className="login-screen">
      <div className="login-card">
        <p className="sam-word">SAM</p>
        <p className="lede">{mode === "client" ? "Today’s leads for your account." : "Oz Leads, for the people who run it."}</p>
        <div className="auth-tabs" role="tablist" aria-label="Sign in as">
          <Link href="/login" role="tab" aria-selected={mode === "staff"} className={mode === "staff" ? "is-active" : undefined}>
            Staff
          </Link>
          <Link href="/login?as=client" role="tab" aria-selected={mode === "client"} className={mode === "client" ? "is-active" : undefined}>
            Client
          </Link>
        </div>
        <LoginForm key={mode} mode={mode} initialError={query.error ? "That email and password did not match." : null} />
      </div>
    </main>
  );
}
