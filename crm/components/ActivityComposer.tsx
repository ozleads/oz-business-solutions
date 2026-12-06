"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/components/client";
import { ACTIVITY_LABEL, COMPOSER_TYPES, type ComposerType } from "@/lib/labels";

export function ActivityComposer({ dealId }: { dealId: string }) {
  const router = useRouter();
  const [type, setType] = useState<ComposerType>("note");
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="composer"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        const result = await postJson(`/api/deals/${dealId}/activities`, { type, body });
        setPending(false);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setBody("");
        router.refresh();
      }}
    >
      <div className="row">
        <label className="field field--inline">
          <span>Type</span>
          <select value={type} onChange={(event) => setType(event.target.value as ComposerType)}>
            {COMPOSER_TYPES.map((item) => (
              <option key={item} value={item}>
                {ACTIVITY_LABEL[item]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span>What happened</span>
        <textarea
          required
          rows={3}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="A call, an email, or the next thing worth remembering."
        />
      </label>
      <div className="row">
        <button className="btn btn--small" type="submit" disabled={pending}>
          {pending ? "Saving…" : "Add to timeline"}
        </button>
        {error ? (
          <p className="field__error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </form>
  );
}
