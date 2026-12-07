"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/components/client";
import { dollarsToCents } from "@/lib/format";
import { CLIENT_STATUSES, CLIENT_STATUS_LABEL, type ClientStatus } from "@/lib/labels";

type Person = { id: string; name: string };

export function NewClientForm({ owners }: { owners: Person[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const price = dollarsToCents(String(form.get("price") ?? ""));
        if (price === null) {
          setError("Enter a price in dollars, or leave it blank.");
          return;
        }
        setPending(true);
        setError(null);
        const result = await postJson("/api/clients", {
          companyName: form.get("companyName"),
          contactName: form.get("contactName"),
          email: form.get("email"),
          phone: form.get("phone"),
          website: form.get("website"),
          niche: form.get("niche"),
          geos: form.get("geos"),
          offerNotes: form.get("offerNotes"),
          dailyLeadCap: Number(form.get("dailyLeadCap") || 10),
          timezone: form.get("timezone") || "America/Toronto",
          ownerUserId: form.get("ownerUserId"),
          priceCents: price || null,
          status: "onboarding",
        });
        setPending(false);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        router.push(`/staff/clients/${String(result.data.clientAccountId)}`);
        router.refresh();
      }}
    >
      <div className="split">
        <label className="field">
          <span>Company</span>
          <input name="companyName" required />
        </label>
        <label className="field">
          <span>Contact</span>
          <input name="contactName" required />
        </label>
      </div>
      <div className="split">
        <label className="field">
          <span>Email</span>
          <input name="email" type="email" required />
        </label>
        <label className="field">
          <span>Phone</span>
          <input name="phone" />
        </label>
      </div>
      <div className="split">
        <label className="field">
          <span>Niche</span>
          <input name="niche" required />
        </label>
        <label className="field">
          <span>Geos</span>
          <input name="geos" required placeholder="Toronto, ON" />
        </label>
      </div>
      <div className="split">
        <label className="field">
          <span>Daily lead cap</span>
          <input name="dailyLeadCap" type="number" min={0} max={500} defaultValue={10} />
        </label>
        <label className="field">
          <span>Monthly price (USD)</span>
          <input name="price" inputMode="decimal" />
        </label>
      </div>
      <label className="field">
        <span>Owner</span>
        <select name="ownerUserId" defaultValue="">
          <option value="">Unassigned</option>
          {owners.map((owner) => (
            <option key={owner.id} value={owner.id}>
              {owner.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Offer notes</span>
        <textarea name="offerNotes" rows={3} />
      </label>
      {error ? <p className="field__error">{error}</p> : null}
      <button className="btn" type="submit" disabled={pending}>
        {pending ? "Saving…" : "Add client"}
      </button>
    </form>
  );
}

export function ClientEditor({
  client,
  owners,
  canBill,
  canSignal,
}: {
  client: {
    id: string;
    companyName: string;
    contactName: string;
    email: string;
    phone: string;
    website: string;
    niche: string;
    geos: string;
    offerNotes: string;
    status: ClientStatus;
    dailyLeadCap: number;
    timezone: string;
    price: string;
    ownerUserId: string;
    whopMemberId: string;
    whopMembershipId: string;
    whopPlanVariantId: string;
    signalHouseCampaignId: string;
    signalHouseBrandId: string;
    signalHouseGroupId: string;
  };
  owners: Person[];
  canBill: boolean;
  canSignal: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const body: Record<string, unknown> = {};
        if (canBill) {
          const price = dollarsToCents(String(form.get("price") ?? ""));
          if (price === null) {
            setError("Enter a price in dollars, or leave it blank.");
            return;
          }
          Object.assign(body, {
            companyName: form.get("companyName"),
            contactName: form.get("contactName"),
            email: form.get("email"),
            phone: form.get("phone"),
            website: form.get("website"),
            niche: form.get("niche"),
            geos: form.get("geos"),
            offerNotes: form.get("offerNotes"),
            status: form.get("status"),
            dailyLeadCap: Number(form.get("dailyLeadCap")),
            timezone: form.get("timezone"),
            priceCents: price || null,
            ownerUserId: form.get("ownerUserId") || null,
            whopMemberId: form.get("whopMemberId"),
            whopMembershipId: form.get("whopMembershipId"),
            whopPlanVariantId: form.get("whopPlanVariantId"),
          });
        }
        if (canSignal) {
          Object.assign(body, {
            signalHouseCampaignId: form.get("signalHouseCampaignId"),
            signalHouseBrandId: form.get("signalHouseBrandId"),
            signalHouseGroupId: form.get("signalHouseGroupId"),
          });
        }
        setPending(true);
        setError(null);
        setMessage(null);
        const result = await postJson(`/api/clients/${client.id}`, body);
        setPending(false);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setMessage("Saved.");
        router.refresh();
      }}
    >
      <div className="split">
        <label className="field">
          <span>Company</span>
          <input name="companyName" defaultValue={client.companyName} required disabled={!canBill} />
        </label>
        <label className="field">
          <span>Contact</span>
          <input name="contactName" defaultValue={client.contactName} required disabled={!canBill} />
        </label>
      </div>
      <div className="split">
        <label className="field">
          <span>Email</span>
          <input name="email" type="email" defaultValue={client.email} required disabled={!canBill} />
        </label>
        <label className="field">
          <span>Phone</span>
          <input name="phone" defaultValue={client.phone} disabled={!canBill} />
        </label>
      </div>
      <div className="split">
        <label className="field">
          <span>Website</span>
          <input name="website" defaultValue={client.website} disabled={!canBill} />
        </label>
        <label className="field">
          <span>Status</span>
          <select name="status" defaultValue={client.status} disabled={!canBill}>
            {CLIENT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {CLIENT_STATUS_LABEL[status]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="split">
        <label className="field">
          <span>Niche</span>
          <input name="niche" defaultValue={client.niche} required disabled={!canBill} />
        </label>
        <label className="field">
          <span>Geos</span>
          <input name="geos" defaultValue={client.geos} required disabled={!canBill} />
        </label>
      </div>
      <div className="split">
        <label className="field">
          <span>Daily lead cap</span>
          <input name="dailyLeadCap" type="number" min={0} max={500} defaultValue={client.dailyLeadCap} disabled={!canBill} />
        </label>
        <label className="field">
          <span>Timezone</span>
          <input name="timezone" defaultValue={client.timezone} disabled={!canBill} />
        </label>
      </div>
      <div className="split">
        <label className="field">
          <span>Monthly price (USD)</span>
          <input name="price" defaultValue={client.price} disabled={!canBill} />
        </label>
        <label className="field">
          <span>Owner</span>
          <select name="ownerUserId" defaultValue={client.ownerUserId} disabled={!canBill}>
            <option value="">Unassigned</option>
            {owners.map((owner) => (
              <option key={owner.id} value={owner.id}>
                {owner.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span>Offer notes</span>
        <textarea name="offerNotes" rows={3} defaultValue={client.offerNotes} disabled={!canBill} />
      </label>
      <h2>Whop</h2>
      <div className="split">
        <label className="field">
          <span>Member id</span>
          <input name="whopMemberId" defaultValue={client.whopMemberId} disabled={!canBill} />
        </label>
        <label className="field">
          <span>Membership id</span>
          <input name="whopMembershipId" defaultValue={client.whopMembershipId} disabled={!canBill} />
        </label>
      </div>
      <label className="field">
        <span>Plan variant id</span>
        <input name="whopPlanVariantId" defaultValue={client.whopPlanVariantId} disabled={!canBill} />
      </label>
      <h2>Signal House</h2>
      <div className="split">
        <label className="field">
          <span>Campaign id</span>
          <input name="signalHouseCampaignId" defaultValue={client.signalHouseCampaignId} disabled={!canSignal} />
        </label>
        <label className="field">
          <span>Brand id</span>
          <input name="signalHouseBrandId" defaultValue={client.signalHouseBrandId} disabled={!canSignal} />
        </label>
      </div>
      <label className="field">
        <span>Group id</span>
        <input name="signalHouseGroupId" defaultValue={client.signalHouseGroupId} disabled={!canSignal} />
      </label>
      {error ? <p className="field__error">{error}</p> : null}
      {message ? <p className="muted">{message}</p> : null}
      {canBill || canSignal ? (
        <button className="btn" type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save client"}
        </button>
      ) : null}
    </form>
  );
}

export function CheckoutButton({ clientId }: { clientId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <div className="stack">
      <button
        className="btn btn--ghost"
        type="button"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError(null);
          const result = await postJson(`/api/clients/${clientId}/checkout`, {});
          setPending(false);
          if (!result.ok) {
            setError(result.error);
            setUrl(null);
            return;
          }
          setUrl(String(result.data.purchaseUrl ?? ""));
        }}
      >
        {pending ? "Starting…" : "Start Whop checkout"}
      </button>
      {url ? (
        <p>
          <a href={url}>Open the checkout link</a>
        </p>
      ) : null}
      {error ? <p className="field__error">{error}</p> : null}
    </div>
  );
}

export function NoteForm({ clientId }: { clientId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const body = String(new FormData(form).get("body") ?? "");
        setPending(true);
        setError(null);
        const result = await postJson(`/api/clients/${clientId}/notes`, { body });
        setPending(false);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        form.reset();
        router.refresh();
      }}
    >
      <label className="field">
        <span>Staff note</span>
        <textarea name="body" rows={3} required />
      </label>
      {error ? <p className="field__error">{error}</p> : null}
      <button className="btn btn--small" type="submit" disabled={pending}>
        {pending ? "Saving…" : "Add note"}
      </button>
    </form>
  );
}

export function PortalUserForm({ clientId }: { clientId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        setPending(true);
        setError(null);
        setMessage(null);
        const result = await postJson(`/api/clients/${clientId}/users`, {
          name: data.get("name"),
          email: data.get("email"),
          password: data.get("password"),
        });
        setPending(false);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        form.reset();
        setMessage("Portal login added.");
        router.refresh();
      }}
    >
      <div className="split">
        <label className="field">
          <span>Name</span>
          <input name="name" required />
        </label>
        <label className="field">
          <span>Email</span>
          <input name="email" type="email" required />
        </label>
      </div>
      <label className="field">
        <span>Password</span>
        <input name="password" type="password" minLength={8} required />
      </label>
      {error ? <p className="field__error">{error}</p> : null}
      {message ? <p className="muted">{message}</p> : null}
      <button className="btn btn--small" type="submit" disabled={pending}>
        {pending ? "Saving…" : "Add portal login"}
      </button>
    </form>
  );
}
