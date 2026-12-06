"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/components/client";

export function TakeLeadButton({ dealId }: { dealId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <span className="inline-action">
      <button
        type="button"
        className="btn btn--small"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError(null);
          const result = await postJson(`/api/deals/${dealId}`, { ownerUserId: "me" });
          setPending(false);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          router.refresh();
        }}
      >
        {pending ? "Taking…" : "Take"}
      </button>
      {error ? <span className="field__error">{error}</span> : null}
    </span>
  );
}
