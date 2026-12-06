"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { postJson } from "@/components/client";
import { formatMoney } from "@/lib/format";
import { PACKAGE_LABEL, REGION_LABEL, STAGE_LABEL, STAGES, type PackageIntent, type Region, type Stage } from "@/lib/labels";

export type PipelineCard = {
  id: string;
  stage: Stage;
  companyName: string;
  region: Region;
  contactName: string | null;
  packageIntent: PackageIntent;
  valueCents: number;
  ownerName: string | null;
  nextStep: string | null;
  engagementStage: string | null;
};

export function PipelineFilters({
  owner,
  region,
  packageIntent,
  owners,
}: {
  owner: string;
  region: string;
  packageIntent: string;
  owners: { id: string; name: string }[];
}) {
  const router = useRouter();

  function push(next: { owner?: string; region?: string; package?: string }) {
    const params = new URLSearchParams();
    const ownerValue = next.owner ?? owner;
    const regionValue = next.region ?? region;
    const packageValue = next.package ?? packageIntent;
    if (ownerValue !== "all") params.set("owner", ownerValue);
    if (regionValue !== "all") params.set("region", regionValue);
    if (packageValue !== "all") params.set("package", packageValue);
    const query = params.toString();
    router.push(query ? `/pipeline?${query}` : "/pipeline");
  }

  return (
    <form className="filters" action="/pipeline">
      <label>
        Owner
        <select name="owner" value={owner} onChange={(event) => push({ owner: event.target.value })}>
          <option value="all">All</option>
          <option value="me">Me</option>
          <option value="unassigned">Unassigned</option>
          {owners.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Region
        <select name="region" value={region} onChange={(event) => push({ region: event.target.value })}>
          <option value="all">All</option>
          <option value="US">United States</option>
          <option value="CA">Canada</option>
        </select>
      </label>
      <label>
        Package
        <select name="package" value={packageIntent} onChange={(event) => push({ package: event.target.value })}>
          <option value="all">All</option>
          <option value="Launch">Launch</option>
          <option value="Grow">Grow</option>
          <option value="Scale">Scale</option>
          <option value="unknown">Unknown</option>
        </select>
      </label>
      <noscript>
        <button className="btn btn--small" type="submit">
          Apply
        </button>
      </noscript>
      <Link href="/pipeline">Reset</Link>
    </form>
  );
}

export function PipelineBoard({ cards }: { cards: PipelineCard[] }) {
  const router = useRouter();
  const dragging = useRef<string | null>(null);
  const [over, setOver] = useState<Stage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [lostFor, setLostFor] = useState<PipelineCard | null>(null);
  const [reason, setReason] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);

  async function move(card: PipelineCard, stage: Stage, lostReason?: string) {
    if (card.stage === stage && stage !== "lost") return;
    if (stage === "lost" && !lostReason?.trim()) {
      setLostFor(card);
      setReason("");
      dialogRef.current?.showModal();
      return;
    }
    setPendingId(card.id);
    setError(null);
    const result = await postJson(`/api/deals/${card.id}`, {
      stage,
      ...(stage === "lost" ? { lostReason } : {}),
    });
    setPendingId(null);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setLostFor(null);
    dialogRef.current?.close();
    router.refresh();
  }

  return (
    <div>
      {error ? (
        <p className="field__error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="kanban">
        {STAGES.map((stage) => {
          const column = cards.filter((card) => card.stage === stage);
          return (
            <section
              key={stage}
              className={over === stage ? "kanban__col is-over" : "kanban__col"}
              aria-label={STAGE_LABEL[stage]}
              onDragOver={(event) => {
                event.preventDefault();
                setOver(stage);
              }}
              onDragLeave={() => setOver((current) => (current === stage ? null : current))}
              onDrop={(event) => {
                event.preventDefault();
                setOver(null);
                const id = event.dataTransfer.getData("text/plain") || dragging.current;
                const card = cards.find((item) => item.id === id);
                dragging.current = null;
                if (card) void move(card, stage);
              }}
            >
              <header className="kanban__head">
                <h2>{STAGE_LABEL[stage]}</h2>
                <span>{column.length}</span>
              </header>
              {column.length === 0 ? <p className="kanban__empty">Empty</p> : null}
              {column.map((card) => (
                <article
                  key={card.id}
                  className="kanban__card"
                  data-stage={card.stage}
                  draggable
                  onDragStart={(event) => {
                    dragging.current = card.id;
                    event.dataTransfer.setData("text/plain", card.id);
                    event.dataTransfer.effectAllowed = "move";
                  }}
                >
                  <h3>
                    <Link href={`/deals/${card.id}`}>{card.companyName}</Link>
                  </h3>
                  <p className="muted">
                    {REGION_LABEL[card.region]}
                    {card.contactName ? ` · ${card.contactName}` : ""}
                  </p>
                  <p className="card__meta">
                    <span className={`pill pill--${card.stage}`}>{PACKAGE_LABEL[card.packageIntent]}</span>
                    <span>{card.valueCents ? formatMoney(card.valueCents) : "No value"}</span>
                  </p>
                  <p className="muted">{card.ownerName ?? "Unassigned"}</p>
                  {card.nextStep ? <p className="card__next">{card.nextStep}</p> : null}
                  {card.engagementStage ? <p className="muted">Engagement · {card.engagementStage}</p> : null}
                  <label className="field field--compact">
                    <span className="sr-only">Stage for {card.companyName}</span>
                    <select
                      aria-label={`Stage for ${card.companyName}`}
                      value={card.stage}
                      disabled={pendingId === card.id}
                      onMouseDown={(event) => event.stopPropagation()}
                      onChange={(event) => void move(card, event.target.value as Stage)}
                    >
                      {STAGES.map((item) => (
                        <option key={item} value={item}>
                          {STAGE_LABEL[item]}
                        </option>
                      ))}
                    </select>
                  </label>
                </article>
              ))}
            </section>
          );
        })}
      </div>
      <dialog
        className="modal"
        ref={dialogRef}
        onClose={() => setLostFor(null)}
        onCancel={() => {
          setLostFor(null);
        }}
      >
        <form
          className="modal__panel"
          onSubmit={(event) => {
            event.preventDefault();
            if (lostFor) void move(lostFor, "lost", reason);
          }}
        >
          <h2>Mark lost</h2>
          <p className="muted">{lostFor ? lostFor.companyName : "This deal"} needs a reason before it leaves the pipeline.</p>
          <label className="field">
            <span>Lost reason</span>
            <input value={reason} onChange={(event) => setReason(event.target.value)} required autoFocus />
          </label>
          <div className="row">
            <button className="btn btn--small" type="submit" disabled={pendingId !== null}>
              {pendingId ? "Saving…" : "Mark lost"}
            </button>
            <button
              className="btn btn--ghost btn--small"
              type="button"
              onClick={() => {
                setLostFor(null);
                dialogRef.current?.close();
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
