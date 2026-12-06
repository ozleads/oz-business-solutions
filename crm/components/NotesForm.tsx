"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/components/client";

export function NotesForm({ companyId, notes }: { companyId: string; notes: string }) {
  const router = useRouter();
  const [value, setValue] = useState(notes);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        setMessage(null);
        const result = await postJson(`/api/companies/${companyId}`, { notes: value });
        setPending(false);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setMessage("Notes saved.");
        router.refresh();
      }}
    >
      <label className="field">
        <span>Notes</span>
        <textarea name="notes" rows={5} value={value} onChange={(event) => setValue(event.target.value)} />
      </label>
      <div className="row">
        <button className="btn btn--small" type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save notes"}
        </button>
        {message ? <p className="muted">{message}</p> : null}
        {error ? <p className="field__error">{error}</p> : null}
      </div>
    </form>
  );
}
