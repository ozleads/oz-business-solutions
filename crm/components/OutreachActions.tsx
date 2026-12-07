"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/components/client";

export function CampaignForm({ side, clients }: { side: "b2b" | "b2c"; clients: { id: string; companyName: string }[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setPending(true);
        setError(null);
        const result = await postJson("/api/outreach/campaigns", {
          side,
          name: form.get("name"),
          signalHouseCampaignId: form.get("signalHouseCampaignId"),
          signalHouseGroupId: form.get("signalHouseGroupId"),
          fromNumbers: form.get("fromNumbers"),
          clientAccountId: form.get("clientAccountId"),
          zips: form.get("zips"),
          templateBody: form.get("templateBody"),
          roundIntervalDays: Number(form.get("roundIntervalDays") || 3),
          maxRounds: Number(form.get("maxRounds") || 3),
        });
        setPending(false);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        event.currentTarget.reset();
        router.refresh();
      }}
    >
      <label className="field">
        <span>Name</span>
        <input name="name" required />
      </label>
      <label className="field">
        <span>Template</span>
        <textarea name="templateBody" rows={3} required defaultValue="Interested? Reply No or STOP to unsubscribe." />
      </label>
      <div className="split">
        <label className="field">
          <span>Signal House campaign</span>
          <input name="signalHouseCampaignId" />
        </label>
        <label className="field">
          <span>Signal House group</span>
          <input name="signalHouseGroupId" />
        </label>
      </div>
      <label className="field">
        <span>From numbers</span>
        <input name="fromNumbers" placeholder="12246431042" />
      </label>
      {side === "b2c" ? (
        <>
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
            <span>Zip codes</span>
            <input name="zips" placeholder="10001, 11215" />
          </label>
        </>
      ) : null}
      <div className="split">
        <label className="field">
          <span>Days between rounds</span>
          <input name="roundIntervalDays" type="number" min={1} defaultValue={3} />
        </label>
        <label className="field">
          <span>Max rounds</span>
          <input name="maxRounds" type="number" min={1} defaultValue={3} />
        </label>
      </div>
      {error ? <p className="field__error">{error}</p> : null}
      <button className="btn" type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save campaign"}
      </button>
    </form>
  );
}

export function ContactActions({
  contactId,
  side,
  canManage,
  canOverride,
  capped,
}: {
  contactId: string;
  side: "b2b" | "b2c";
  canManage: boolean;
  canOverride: boolean;
  capped: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function run(action: string, override = false) {
    setPending(true);
    setError(null);
    const result = await postJson(`/api/outreach/contacts/${contactId}`, { action, override });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  return (
    <div className="row-actions">
      {side === "b2b" ? (
        <>
          <button className="btn btn--small btn--ghost" type="button" disabled={pending} onClick={() => run("contacted")}>
            Mark contacted
          </button>
          {canManage ? (
            <button
              className="btn btn--small"
              type="button"
              disabled={pending}
              onClick={() => {
                if (!window.confirm("Create a client from this contractor?")) return;
                void run("create_client");
              }}
            >
              Create client
            </button>
          ) : null}
        </>
      ) : (
        <button
          className="btn btn--small"
          type="button"
          disabled={pending || (capped && !canOverride)}
          onClick={() => run("deliver", capped)}
        >
          {capped ? "Deliver over cap" : "Qualify and deliver"}
        </button>
      )}
      {error ? <p className="field__error">{error}</p> : null}
    </div>
  );
}

export function QualifyAllButton({ ids }: { ids: string[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  if (ids.length === 0) return null;
  return (
    <div className="row-actions">
      <button
        className="btn btn--small"
        type="button"
        disabled={pending}
        onClick={async () => {
          if (!window.confirm(`Qualify and deliver ${ids.length} homeowner${ids.length === 1 ? "" : "s"}?`)) return;
          setPending(true);
          setError(null);
          for (const id of ids) {
            const result = await postJson(`/api/outreach/contacts/${id}`, { action: "deliver" });
            if (!result.ok) {
              setError(result.error);
              setPending(false);
              router.refresh();
              return;
            }
          }
          setPending(false);
          router.refresh();
        }}
      >
        {pending ? "Qualifying…" : "Qualify all"}
      </button>
      {error ? <p className="field__error">{error}</p> : null}
    </div>
  );
}

export function QueueRoundButton({ campaignId }: { campaignId: string }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <div>
      <button
        className="btn btn--small"
        type="button"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError(null);
          const result = await postJson(`/api/outreach/campaigns/${campaignId}/queue`, {});
          setPending(false);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          const csv = String(result.data.csv ?? "");
          const count = Number(result.data.count ?? 0);
          const send = result.data.send as { todo?: string } | undefined;
          if (csv && count > 0) {
            const blob = new Blob([csv], { type: "text/csv" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "next-round.csv";
            link.click();
            URL.revokeObjectURL(url);
          }
          setMessage(count === 0 ? "Nobody is due for the next round." : `Marked ${count} scheduled. ${send?.todo ?? ""}`);
          router.refresh();
        }}
      >
        {pending ? "Queuing…" : "Queue next round"}
      </button>
      {message ? <p className="muted">{message}</p> : null}
      {error ? <p className="field__error">{error}</p> : null}
    </div>
  );
}

export function BackfillButton() {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <div>
      <button
        className="btn btn--small btn--ghost"
        type="button"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          const result = await postJson("/api/outreach/backfill", {});
          setPending(false);
          if (!result.ok) {
            setMessage(result.error);
            return;
          }
          setMessage(result.data.configured ? `Imported ${String(result.data.imported)} inbound messages.` : "Signal House key is unset. Nothing was pulled.");
          router.refresh();
        }}
      >
        {pending ? "Pulling…" : "Pull inbound"}
      </button>
      {message ? <p className="muted">{message}</p> : null}
    </div>
  );
}

export function PortalPasswordForm({ clientId, userId }: { clientId: string; userId: string }) {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <form
      className="row-actions"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const password = String(new FormData(form).get("password") ?? "");
        setPending(true);
        setError(null);
        const result = await postJson(`/api/clients/${clientId}/users/${userId}/reset`, { password });
        setPending(false);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        form.reset();
        setMessage("Password reset.");
      }}
    >
      <input name="password" type="password" minLength={8} required placeholder="New password" aria-label="New portal password" />
      <button className="btn btn--small btn--ghost" type="submit" disabled={pending}>
        {pending ? "Saving…" : "Reset password"}
      </button>
      {message ? <span className="muted">{message}</span> : null}
      {error ? <span className="field__error">{error}</span> : null}
    </form>
  );
}
