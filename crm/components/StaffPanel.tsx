"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/components/client";
import { ROLE_LABEL, ROLES } from "@/lib/labels";

type Department = { id: string; label: string };

export function StaffInvite({ departments }: { departments: Department[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        setPending(true);
        setError(null);
        const result = await postJson("/api/staff", {
          name: data.get("name"),
          email: data.get("email"),
          password: data.get("password"),
          role: data.get("role"),
          departmentId: data.get("departmentId"),
        });
        setPending(false);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        form.reset();
        router.refresh();
      }}
    >
      <h2>Invite</h2>
      <div className="split">
        <label className="field">
          <span>Name</span>
          <input name="name" required />
        </label>
        <label className="field">
          <span>Email</span>
          <input name="email" type="email" required />
        </label>
      </div>
      <div className="split">
        <label className="field">
          <span>Password</span>
          <input name="password" type="password" minLength={8} required />
        </label>
        <label className="field">
          <span>Role</span>
          <select name="role" defaultValue="closer">
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABEL[role]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span>Department</span>
        <select name="departmentId" required defaultValue={departments[0]?.id ?? ""}>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.label}
            </option>
          ))}
        </select>
      </label>
      {error ? <p className="field__error">{error}</p> : null}
      <button className="btn" type="submit" disabled={pending}>
        {pending ? "Saving…" : "Invite"}
      </button>
    </form>
  );
}

export function AccessButton({ userId, active }: { userId: string; active: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <span>
      <button
        className="btn btn--small btn--ghost"
        type="button"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError(null);
          const result = await postJson(`/api/staff/${userId}`, { isActive: !active });
          setPending(false);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          router.refresh();
        }}
      >
        {active ? "Deactivate" : "Activate"}
      </button>
      {error ? <span className="field__error"> {error}</span> : null}
    </span>
  );
}
