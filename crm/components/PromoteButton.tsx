"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/components/client";

export function PromoteButton({ dealId }: { dealId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <div className="stack">
      <button
        className="btn btn--small"
        type="button"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError(null);
          const result = await postJson(`/api/deals/${dealId}/promote`, {});
          setPending(false);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          router.push(`/staff/clients/${String(result.data.clientAccountId)}`);
          router.refresh();
        }}
      >
        {pending ? "Promoting…" : "Promote to client"}
      </button>
      {error ? <p className="field__error">{error}</p> : null}
    </div>
  );
}
