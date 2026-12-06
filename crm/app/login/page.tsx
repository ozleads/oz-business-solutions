import type { Metadata } from "next";
import { Monogram } from "@/components/Monogram";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const query = await searchParams;
  return (
    <main className="login-screen">
      <div className="login-card">
        <div className="brand brand--on-dark">
          <Monogram size={36} />
          <span>
            <strong>OZ</strong>
            <small>CRM</small>
          </span>
        </div>
        <h1>Sign in</h1>
        <p className="lede">Partners and specialists. This desk is not on the public site.</p>
        <LoginForm initialError={query.error ? "That email and password did not match." : null} />
      </div>
    </main>
  );
}
