"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/components/client";

export function CostForm({ clientId, configured }: { clientId: string; configured: boolean }) {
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
        const mode = String(data.get("mode"));
        setPending(true);
        setError(null);
        const result = await postJson(`/api/clients/${clientId}/costs`, {
          mode,
          periodStart: data.get("periodStart"),
          periodEnd: data.get("periodEnd"),
          messageSpendDollars: data.get("messageSpendDollars"),
          feeDollars: data.get("feeDollars"),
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
      <div className="split">
        <label className="field">
          <span>From</span>
          <input name="periodStart" type="date" required />
        </label>
        <label className="field">
          <span>To</span>
          <input name="periodEnd" type="date" required />
        </label>
      </div>
      <label className="field">
        <span>How</span>
        <select name="mode" defaultValue={configured ? "pull" : "manual"}>
          <option value="pull" disabled={!configured}>
            Pull from Signal House
          </option>
          <option value="manual">Enter a snapshot</option>
        </select>
      </label>
      <div className="split">
        <label className="field">
          <span>Message spend (USD)</span>
          <input name="messageSpendDollars" inputMode="decimal" placeholder="0.00" />
        </label>
        <label className="field">
          <span>Fees (USD)</span>
          <input name="feeDollars" inputMode="decimal" placeholder="0.00" />
        </label>
      </div>
      <p className="muted">Manual amounts are used only for an entered snapshot. A pull ignores them and uses the campaign wallet.</p>
      {error ? <p className="field__error">{error}</p> : null}
      <button className="btn btn--small" type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save snapshot"}
      </button>
    </form>
  );
}
