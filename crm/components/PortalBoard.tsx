"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/components/client";
import { LEAD_STATUS_LABEL, type LeadStatus } from "@/lib/labels";

type Lead = {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  state: string;
  status: LeadStatus;
};

export function PortalBoard({ leads }: { leads: Lead[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function mark(id: string, status: "viewed" | "contacted") {
    setPending(true);
    setError(null);
    const result = await postJson(`/api/portal/leads/${id}`, { status }, { loginPath: "/portal/login" });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  if (leads.length === 0) return <p>No leads have been delivered today.</p>;

  return (
    <div className="stack">
      {error ? <p className="field__error">{error}</p> : null}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Lead</th>
              <th>Where</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {leads.map((lead) => (
              <tr key={lead.id}>
                <td>
                  <strong>{lead.fullName}</strong>
                  <div className="muted">{[lead.phone, lead.email].filter(Boolean).join(" · ")}</div>
                </td>
                <td>{[lead.city, lead.state].filter(Boolean).join(", ")}</td>
                <td>{LEAD_STATUS_LABEL[lead.status]}</td>
                <td>
                  <div className="row-actions">
                    {lead.status === "delivered" ? (
                      <button className="btn btn--small btn--ghost" type="button" disabled={pending} onClick={() => mark(lead.id, "viewed")}>
                        Viewed
                      </button>
                    ) : null}
                    {lead.status === "delivered" || lead.status === "viewed" ? (
                      <button className="btn btn--small" type="button" disabled={pending} onClick={() => mark(lead.id, "contacted")}>
                        Contacted
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function PortalLogout() {
  return (
    <button
      className="btn btn--small btn--ghost"
      type="button"
      onClick={async () => {
        await fetch("/api/portal/logout", { method: "POST" });
        window.location.href = "/portal/login";
      }}
    >
      Sign out
    </button>
  );
}
