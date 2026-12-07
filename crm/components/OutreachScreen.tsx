import Link from "next/link";
import { BackfillButton, CampaignForm, ContactActions, QualifyAllButton, QueueRoundButton } from "@/components/OutreachActions";
import { prisma } from "@/lib/db";
import { isDueForRound, isSuppressed } from "@/lib/outreach";
import { addDays, startOfZonedDay } from "@/lib/day";

const TABS = [
  { id: "campaigns", slug: "campaigns", label: "Campaigns" },
  { id: "no_reply", slug: "no-reply", label: "No reply" },
  { id: "yes", slug: "yes", label: "Yes" },
  { id: "suppressed", slug: "suppressed", label: "Suppressed" },
  { id: "other", slug: "other", label: "Other" },
] as const;

type Tab = (typeof TABS)[number]["id"];

export async function OutreachScreen({
  side,
  tab,
  query,
  canManage,
  canOverride,
}: {
  side: "b2b" | "b2c";
  tab: string;
  query: string;
  canManage: boolean;
  canOverride: boolean;
}) {
  const current = (TABS.some((item) => item.id === tab || item.slug === tab) ? TABS.find((item) => item.id === tab || item.slug === tab)!.id : "campaigns") as Tab;
  const base = side === "b2b" ? "/staff/contractors" : "/staff/homeowners";
  const title = side === "b2b" ? "Contractors" : "Homeowners";
  const [campaigns, clients] = await Promise.all([
    prisma.outreachCampaign.findMany({
      where: { side },
      orderBy: { name: "asc" },
      include: { clientAccount: { select: { id: true, companyName: true, dailyLeadCap: true, timezone: true } } },
    }),
    side === "b2c"
      ? prisma.clientAccount.findMany({ orderBy: { companyName: "asc" }, select: { id: true, companyName: true } })
      : Promise.resolve([]),
  ]);

  const contacts =
    current === "campaigns"
      ? []
      : await prisma.outreachContact.findMany({
          where: {
            side,
            bucket: current,
            ...(query
              ? {
                  OR: [
                    { phoneNormalized: { contains: query.replace(/\D/g, "") || query } },
                    { name: { contains: query } },
                  ],
                }
              : {}),
          },
          include: {
            campaign: { include: { clientAccount: { select: { companyName: true } } } },
            messages: { orderBy: { receivedAt: "desc" }, take: 8 },
          },
          orderBy: { updatedAt: "desc" },
        });

  const caps = new Map<string, { used: number; cap: number }>();
  if (side === "b2c" && current === "yes") {
    for (const campaign of campaigns) {
      if (!campaign.clientAccount) continue;
      const start = startOfZonedDay(campaign.clientAccount.timezone);
      const used = await prisma.lead.count({
        where: {
          clientAccountId: campaign.clientAccount.id,
          status: { in: ["delivered", "viewed", "contacted"] },
          deliveredAt: { gte: start, lt: addDays(start, 1) },
        },
      });
      caps.set(campaign.clientAccount.id, { used, cap: campaign.clientAccount.dailyLeadCap });
    }
  }

  const dueFlags = new Map<string, boolean>();
  if (current === "no_reply") {
    for (const contact of contacts) {
      const blocked = await isSuppressed(contact.phoneNormalized, contact.campaign);
      dueFlags.set(contact.id, !blocked && isDueForRound(contact, contact.campaign));
    }
  }

  return (
    <>
      <header className="page-head">
        <div>
          <h1>{title}</h1>
          <p>
            {side === "b2b"
              ? "Contractors we text about finding leads for them. A Yes can become a client. These names never appear in a client portal."
              : "Homeowners in a client’s zip codes. A Yes is qualified by a person, then delivered only to that campaign’s client."}
          </p>
        </div>
        <BackfillButton />
      </header>
      <nav className="tabs" aria-label={`${title} sections`}>
        {TABS.map((item) => (
          <Link key={item.id} href={`${base}/${item.slug}`} className={item.id === current ? "is-active" : undefined} aria-current={item.id === current ? "page" : undefined}>
            {item.label}
          </Link>
        ))}
      </nav>

      {current === "campaigns" ? (
        <section className="section">
          {campaigns.length === 0 ? <p className="muted">No campaigns yet.</p> : null}
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Signal House</th>
                  {side === "b2c" ? <th>Client</th> : null}
                  {side === "b2c" ? <th>Zips</th> : null}
                  <th>Rounds</th>
                  <th>Template</th>
                </tr>
              </thead>
              <tbody>
                {campaigns.map((campaign) => (
                  <tr key={campaign.id}>
                    <td>
                      {campaign.name}
                      {campaign.isActive ? "" : " · paused"}
                    </td>
                    <td>
                      {campaign.signalHouseCampaignId || "—"}
                      <div className="muted">{campaign.fromNumbers || "No from number"}</div>
                    </td>
                    {side === "b2c" ? <td>{campaign.clientAccount?.companyName ?? "—"}</td> : null}
                    {side === "b2c" ? <td>{campaign.zips || "—"}</td> : null}
                    <td>
                      every {campaign.roundIntervalDays}d · {campaign.maxRounds} max
                    </td>
                    <td>{campaign.templateBody}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {canManage ? (
            <>
              <h2>New campaign</h2>
              <CampaignForm side={side} clients={clients} />
            </>
          ) : (
            <p className="muted">Closers and admins map campaigns.</p>
          )}
        </section>
      ) : (
        <section className="section">
          <form className="row-actions" action={`${base}/${TABS.find((item) => item.id === current)?.slug ?? "campaigns"}`} method="get">
            <label className="field">
              <span className="sr-only">Search</span>
              <input name="q" defaultValue={query} placeholder="Phone or name" />
            </label>
            <button className="btn btn--small" type="submit">
              Search
            </button>
          </form>
          {contacts.length === 0 ? <p className="muted">Nothing in this list.</p> : null}
          {side === "b2c" && current === "yes" && canManage ? <QualifyAllButton ids={contacts.map((contact) => contact.id)} /> : null}
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Phone</th>
                  <th>Name</th>
                  <th>Campaign</th>
                  <th>Reply</th>
                  {current === "no_reply" ? <th>Round</th> : null}
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {contacts.map((contact) => {
                  const cap = contact.clientAccountId ? caps.get(contact.clientAccountId) : contact.campaign.clientAccountId ? caps.get(contact.campaign.clientAccountId) : undefined;
                  const capped = Boolean(cap && cap.used >= cap.cap);
                  return (
                    <tr key={contact.id}>
                      <td>{contact.phoneNormalized}</td>
                      <td>
                        {contact.name || "—"}
                        {contact.staffContactedAt ? <div className="muted">Contacted</div> : null}
                        {contact.clientAccountId && side === "b2b" ? (
                          <div>
                            <Link href={`/staff/clients/${contact.clientAccountId}`}>Client</Link>
                          </div>
                        ) : null}
                      </td>
                      <td>
                        {contact.campaign.name}
                        {side === "b2c" && contact.campaign.clientAccount ? <div className="muted">{contact.campaign.clientAccount.companyName}</div> : null}
                      </td>
                      <td>
                        {contact.lastInboundBody || "—"}
                        {contact.messages.length > 0 ? (
                          <details>
                            <summary>Conversation</summary>
                            <ul className="plain-list">
                              {contact.messages.map((message) => (
                                <li key={message.id}>
                                  {message.body} <span className="muted">{message.classification}</span>
                                </li>
                              ))}
                            </ul>
                          </details>
                        ) : null}
                      </td>
                      {current === "no_reply" ? (
                        <td>
                          {contact.roundNumber}
                          {dueFlags.get(contact.id) ? <div className="muted">Due for round {contact.lastOutboundAt ? contact.roundNumber + 1 : contact.roundNumber}</div> : null}
                        </td>
                      ) : null}
                      <td>
                        {current === "yes" ? (
                          <>
                            {capped ? <p className="muted">Cap {cap?.used}/{cap?.cap} today.</p> : null}
                            <ContactActions contactId={contact.id} side={side} canManage={canManage} canOverride={canOverride} capped={capped} />
                          </>
                        ) : null}
                        {current === "no_reply" && dueFlags.get(contact.id) ? <QueueRoundButton campaignId={contact.campaignId} /> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
