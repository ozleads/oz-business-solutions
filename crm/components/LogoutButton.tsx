"use client";

export function LogoutButton() {
  return (
    <button
      type="button"
      className="btn btn--ghost btn--small"
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        window.location.href = "/staff/login";
      }}
    >
      Sign out
    </button>
  );
}
