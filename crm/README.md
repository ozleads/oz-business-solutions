# OZ CRM

Private desk for OZ Business Solutions, plus the OzLeadz client portal. The desk is the source of truth for companies, contacts, and deals. OzLeadz delivers a daily cap of leads to paying clients, records Signal House cost per lead, and gates the portal with Whop.

GoHighLevel is not used. SMS, a dialer, calendars, and funnels are later in-house work, not this app.

Local stack: Next.js 16.5.0 (App Router) + TypeScript, Prisma, and SQLite. No database server is required. The marketing site in `site/` uses the same Next.js version and still builds as a static export.

## Run it

Requires Node 20+.

```bash
cd crm
npm install
cp .env.example .env
npx prisma migrate deploy
npm run db:seed
npm run dev          # http://localhost:3001 or http://127.0.0.1:3001
```

`OZ_DEV_ENTITLEMENT=1` is in `.env.example`. With the Whop keys empty, that flag treats every **active** client as entitled so the portal can be opened locally. Once `WHOP_API_KEY` and `WHOP_WEBHOOK_SECRET` are both set, the flag is ignored and the portal requires `whopEntitled` from a signed webhook.

If this folder already has a `dev.db` from `prisma db push` (no `_prisma_migrations` table), either reset it or mark the Phase 1 baseline as applied before deploying:

```bash
npx prisma migrate resolve --applied 20261206000000_phase1_init
npx prisma migrate deploy
```

Other scripts:

```bash
npm run typecheck
npm run db:reset     # drops the local SQLite file, applies migrations, and seeds again
npm run build && npm start
```

The database file is `crm/prisma/dev.db` (gitignored). `DATABASE_URL="file:./dev.db"` is resolved from the Prisma schema folder.

### Sign in

Staff use `/login` and the `oz_session` cookie. Clients use `/portal/login` and a separate `oz_portal` cookie.

| Email | Password | Who |
| --- | --- | --- |
| `partner@ozgrowthco.com` | `oz-partner-dev` | Samira Adel, admin, Sales. Full desk. |
| `closer@ozgrowthco.com` | `oz-closer-dev` | Avery Cho, closer. Clients, profiles, billing. |
| `setter@ozgrowthco.com` | `oz-setter-dev` | Miles Grant, setter. Create, import, assign, and drop leads. |
| `ops@ozgrowthco.com` | `oz-ops-dev` | Sloane Park, ops. Signal House ids and cost per lead. |
| `client@brightpath.example` | `oz-client-dev` | Dana Cho, Brightpath Clinics portal. |

`leah@`, `jordan@`, and `rafael@ozgrowthco.com` are also admins. `priya@` and `noah@ozgrowthco.com` are ops. Those five still use `oz-partner-dev`. Change `AUTH_SECRET` before this is hosted anywhere shared.

Roles are enforced. Admin sees the pipeline. Closer lands on Clients. Setter lands on Leads. Ops lands on Costs. A deactivated staff login cannot sign in.

## With the marketing site

The public site (`site/`) is a static export for GitHub Pages, so it cannot host its own API route. The contact form posts JSON to this app’s `POST /api/intake`, and this app writes the SQLite database the desk reads.

1. Start the CRM on port 3001 (commands above).
2. In another terminal, from `site/`: `npm install && npm run dev` (port 3000).
3. Open http://localhost:3000/contact/ and send the form. Choose a region. The form’s dev build posts to `http://127.0.0.1:3001/api/intake` unless `NEXT_PUBLIC_CRM_URL` is set.
4. Refresh the CRM home. The submission is an unassigned deal at **New lead**, with a contact, a company, and a form activity.

A second submission from the same email attaches to that contact’s open deal instead of opening another one.

`INTAKE_CORS_ORIGINS` must include the site origin the browser uses (`http://localhost:3000` and `http://127.0.0.1:3000` are the defaults). A production build of the site only posts when `NEXT_PUBLIC_CRM_URL` is set to the CRM origin; otherwise the form tells the visitor to email instead of pretending the note was sent.

Intake creates:

- Company (matched by name, or created; region US or CA)
- Contact (`source` website, `departmentInterest` from the “what you need” choice)
- Deal (`stage` new_lead, `packageIntent` Launch, Grow, Scale, or unknown)
- Activity (`type` form)

## What is on the desk

- **Home** — your open deals, unassigned new leads (with Take), recent activity
- **Pipeline** — stages from new lead through won or lost; drag a card or use the stage menu; filter by owner, region, and package
- **Company and contact** — record plus timeline. Company notes save.
- **Deal** — stage, package, value, owner, primary contact, next step, lost reason, and an activity composer
- **Settings** — invite staff, deactivate a login, departments (admin)
- **Clients** — OzLeadz profile, cap, geos, niche, Whop ids, Signal House ids, portal logins, staff notes
- **Leads** — create, CSV or JSON import, assign, drop, or mark invalid
- **Costs** — Signal House pull, or a manual snapshot when the key is unset
- **Portal** (`/portal`) — today’s delivered leads for one client. Staff notes, other clients, costs, and settings stay on the desk.

Departments are seeded from `site/lib/contact.ts`: General, Sales, Client success, Support, Marketing, Operations. Marketing, Sales, Client success, and Operations are the working departments. General and Support are routing inboxes.

Deal stages: `new_lead` → `contacted` → `discovery_booked` → `audit_qualified` → `proposal_sent` → `won` or `lost`.

Marking a deal **won** does not start lead delivery. On a won deal, **Promote to client** copies the company and primary contact into a ClientAccount. Values are USD cents. An older database may still contain an Engagement table. The desk does not show those rows and does not write new ones.

## Environment

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Prisma URL. Local default `file:./dev.db`. |
| `AUTH_SECRET` | HMAC key for the session cookie. At least 32 characters. |
| `INTAKE_CORS_ORIGINS` | Comma-separated browser origins allowed to post the contact form. |
| `SIGNAL_HOUSE_API_KEY` | Bearer token for `https://v2.signalhouse.io`. Unset: no network call; costs show “not configured” and accept a manual snapshot. A blank line in `.env` does not clear a key already present in the process environment. |
| `WHOP_API_KEY` | Bearer token for `POST https://api.whop.com/api/v1/checkout_configurations`. Unset: checkout is skipped. |
| `WHOP_WEBHOOK_SECRET` | Standard Webhooks secret (`ws_...`, used as UTF-8, prefix kept). Unset: `POST /api/webhooks/whop` returns 503 and ignores the body. |
| `WHOP_ACCOUNT_ID` | Optional Whop company id (`biz_...`) sent as `account_id` on checkout. |
| `OZ_DEV_ENTITLEMENT` | `1` entitles every active client **only while both Whop keys are unset**. |

Signal House spend is the sum of wallet debits for the client’s group and campaign. SMS, MMS, and RCS rows are message spend. Other debits are fees. Cost per lead divides that sum by OzLeadz leads delivered in the period, not by Signal House message quantity. Dates sent to Signal House are UTC days.

Whop checkout uses the client’s plan variant id and sends `metadata.client_account_id`. The webhook accepts `membership.activated`, `membership.updated`, and `payment.succeeded`, checks the signature, and rejects timestamps more than five minutes off. The same webhook id is stored once.

To use Postgres later, point `provider` in `prisma/schema.prisma` at `postgresql` and set `DATABASE_URL`. This app does not run Postgres.

## Left for later

OzLeadz is the client, lead, cost, and billing slice. Delivery is a ClientAccount.

GoHighLevel is out. There is no sync and this app does not call its API. Conversations, calendars, funnels, SMS, and a dialer are later slices of an in-house platform (Phase 3). Call recording is Phase 4. Sub-accounts are Phase 5.

Live `WHOP_API_KEY`, `WHOP_WEBHOOK_SECRET`, and `SIGNAL_HOUSE_API_KEY` are still required before checkout, signed webhooks, or a real campaign pull. Without them, local development uses the dev entitlement flag and a manual cost snapshot.
