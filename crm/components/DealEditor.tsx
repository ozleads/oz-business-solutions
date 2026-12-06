"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { postJson } from "@/components/client";
import { centsToDollars, dollarsToCents } from "@/lib/format";
import { PACKAGE_LABEL, PACKAGES, STAGE_LABEL, STAGES, type PackageIntent, type Stage } from "@/lib/labels";

type Person = { id: string; name: string };

export function DealEditor({
  deal,
  owners,
  contacts,
}: {
  deal: {
    id: string;
    stage: Stage;
    packageIntent: PackageIntent;
    valueCents: number;
    ownerUserId: string | null;
    nextStep: string;
    lostReason: string;
    primaryContactId: string | null;
  };
  owners: Person[];
  contacts: Person[];
}) {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>(deal.stage);
  const [packageIntent, setPackageIntent] = useState<PackageIntent>(deal.packageIntent);
  const [dollars, setDollars] = useState(deal.valueCents ? centsToDollars(deal.valueCents) : "");
  const [ownerUserId, setOwnerUserId] = useState(deal.ownerUserId ?? "");
  const [primaryContactId, setPrimaryContactId] = useState(deal.primaryContactId ?? "");
  const [nextStep, setNextStep] = useState(deal.nextStep);
  const [lostReason, setLostReason] = useState(deal.lostReason);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setStage(deal.stage);
    setPackageIntent(deal.packageIntent);
    setDollars(deal.valueCents ? centsToDollars(deal.valueCents) : "");
    setOwnerUserId(deal.ownerUserId ?? "");
    setPrimaryContactId(deal.primaryContactId ?? "");
    setNextStep(deal.nextStep);
    setLostReason(deal.lostReason);
  }, [deal]);

  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault();
        setError(null);
        setMessage(null);
        if (stage === "lost" && !lostReason.trim()) {
          setError("Add a lost reason before marking the deal lost.");
          return;
        }
        const valueCents = dollarsToCents(dollars);
        if (valueCents === null) {
          setError("Enter a value in dollars, such as 2500 or 2500.00.");
          return;
        }
        setPending(true);
        const result = await postJson(`/api/deals/${deal.id}`, {
          stage,
          packageIntent,
          valueCents,
          ownerUserId: ownerUserId || null,
          primaryContactId: primaryContactId || null,
          nextStep,
          lostReason: stage === "lost" ? lostReason : null,
        });
        setPending(false);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setMessage("Saved.");
        router.refresh();
      }}
    >
      <label className="field">
        <span>Stage</span>
        <select value={stage} onChange={(event) => setStage(event.target.value as Stage)}>
          {STAGES.map((item) => (
            <option key={item} value={item}>
              {STAGE_LABEL[item]}
            </option>
          ))}
        </select>
      </label>
      {stage === "lost" ? (
        <label className="field">
          <span>Lost reason</span>
          <input value={lostReason} onChange={(event) => setLostReason(event.target.value)} required />
        </label>
      ) : null}
      <label className="field">
        <span>Package</span>
        <select value={packageIntent} onChange={(event) => setPackageIntent(event.target.value as PackageIntent)}>
          {PACKAGES.map((item) => (
            <option key={item} value={item}>
              {PACKAGE_LABEL[item]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Value (USD)</span>
        <input
          inputMode="decimal"
          placeholder="Leave blank if unknown"
          value={dollars}
          onChange={(event) => setDollars(event.target.value)}
        />
      </label>
      <label className="field">
        <span>Owner</span>
        <select value={ownerUserId} onChange={(event) => setOwnerUserId(event.target.value)}>
          <option value="">Unassigned</option>
          {owners.map((owner) => (
            <option key={owner.id} value={owner.id}>
              {owner.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Primary contact</span>
        <select value={primaryContactId} onChange={(event) => setPrimaryContactId(event.target.value)}>
          <option value="">None</option>
          {contacts.map((contact) => (
            <option key={contact.id} value={contact.id}>
              {contact.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Next step</span>
        <input value={nextStep} onChange={(event) => setNextStep(event.target.value)} />
      </label>
      <div className="row">
        <button className="btn" type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save deal"}
        </button>
        {message ? (
          <p className="muted" role="status">
            {message}
          </p>
        ) : null}
        {error ? (
          <p className="field__error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </form>
  );
}
