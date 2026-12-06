"use client";

import { useState } from "react";

export function LoginForm({ mode, initialError = null }: { mode: "staff" | "client"; initialError?: string | null }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(initialError);
  const [pending, setPending] = useState(false);
  const action = mode === "client" ? "/api/portal/login" : "/api/auth/login";

  return (
    <form
      className="stack"
      method="post"
      action={action}
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        try {
          const response = await fetch(action, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ email, password }),
          });
          const data = (await response.json().catch(() => null)) as { error?: string; home?: string } | null;
          if (!response.ok) {
            setError(data?.error || "That email and password did not match.");
            setPending(false);
            return;
          }
          window.location.href = mode === "client" ? "/portal" : data?.home || "/";
        } catch {
          setError("SAM could not be reached.");
          setPending(false);
        }
      }}
    >
      <label className="field">
        <span>Email</span>
        <input
          name="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <label className="field">
        <span>Password</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      {error ? (
        <p className="field__error" role="alert">
          {error}
        </p>
      ) : null}
      <button className="btn" type="submit" disabled={pending}>
        {pending ? "Signing in…" : mode === "client" ? "Open today’s leads" : "Sign in"}
      </button>
    </form>
  );
}
