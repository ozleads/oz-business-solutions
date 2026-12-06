"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/components/client";
import { LEAD_STATUS_LABEL, type LeadStatus } from "@/lib/labels";

type ClientOption = { id: string; companyName: string };
type LeadRow = {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  state: string;
  status: LeadStatus;
  clientAccountId: string;
  companyName: string;
};

export function LeadDesk({ leads, clients }: { leads: LeadRow[]; clients: ClientOption[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function send(url: string, body: unknown) {
    setPending(true);
    setError(null);
    setMessage(null);
    const result = await postJson(url, body);
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setMessage("Saved.");
    router.refresh();
  }

  return (
    <div className="stack">
      <form
        className="stack"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          await send("/api/leads", {
            clientAccountId: data.get("clientAccountId"),
            fullName: data.get("fullName"),
            phone: data.get("phone"),
            email: data.get("email"),
            city: data.get("city"),
            state: data.get("state"),
            source: "staff",
          });
          form.reset();
        }}
      >
        <h2>New lead</h2>
        <label className="field">
          <span>Client</span>
          <select name="clientAccountId" required defaultValue="">
            <option value="" disabled>
              Choose a client
            </option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.companyName}
              </option>
            ))}
          </select>
        </label>
        <div className="split">
          <label className="field">
            <span>Name</span>
            <input name="fullName" required />
          </label>
          <label className="field">
            <span>Phone</span>
            <input name="phone" />
          </label>
        </div>
        <div className="split">
          <label className="field">
            <span>Email</span>
            <input name="email" type="email" />
          </label>
          <label className="field">
            <span>City</span>
            <input name="city" />
          </label>
        </div>
        <label className="field">
          <span>State</span>
          <input name="state" />
        </label>
        <button className="btn" type="submit" disabled={pending}>
          Queue lead
        </button>
      </form>

      <form
        className="stack"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          setPending(true);
          setError(null);
          const result = await postJson("/api/leads/import", {
            clientAccountId: data.get("clientAccountId"),
            raw: data.get("raw"),
          });
          setPending(false);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          setMessage(`Imported ${String(result.data.count)} leads.`);
          form.reset();
          router.refresh();
        }}
      >
        <h2>Import</h2>
        <p className="muted">CSV header: name, phone, email, city, state. Or a JSON array with those fields.</p>
        <label className="field">
          <span>Client</span>
          <select name="clientAccountId" required defaultValue="">
            <option value="" disabled>
              Choose a client
            </option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.companyName}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Leads</span>
          <textarea name="raw" rows={5} required />
        </label>
        <button className="btn btn--ghost" type="submit" disabled={pending}>
          Import
        </button>
      </form>

      {error ? <p className="field__error">{error}</p> : null}
      {message ? <p className="muted">{message}</p> : null}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Lead</th>
              <th>Client</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {leads.map((lead) => (
              <tr key={lead.id}>
                <td>
                  <strong>{lead.fullName}</strong>
                  <div className="muted">
                    {[lead.phone, lead.email, [lead.city, lead.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}
                  </div>
                </td>
                <td>{lead.companyName}</td>
                <td>{LEAD_STATUS_LABEL[lead.status]}</td>
                <td>
                  <div className="row-actions">
                    <button className="btn btn--small btn--ghost" type="button" disabled={pending} onClick={() => send(`/api/leads/${lead.id}`, { status: "returned" })}>
                      Drop
                    </button>
                    <button className="btn btn--small btn--ghost" type="button" disabled={pending} onClick={() => send(`/api/leads/${lead.id}`, { status: "invalid" })}>
                      Invalid
                    </button>
                    {lead.status === "queued" || lead.status === "returned" ? (
                      <select
                        aria-label={`Assign ${lead.fullName}`}
                        defaultValue=""
                        onChange={(event) => {
                          const clientAccountId = event.target.value;
                          if (!clientAccountId) return;
                          event.target.value = "";
                          void send(`/api/leads/${lead.id}`, { clientAccountId });
                        }}
                      >
                        <option value="">Assign</option>
                        {clients
                          .filter((client) => client.id !== lead.clientAccountId)
                          .map((client) => (
                            <option key={client.id} value={client.id}>
                              {client.companyName}
                            </option>
                          ))}
                      </select>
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
