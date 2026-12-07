# Oz Leads operating system

Staff work in **SAM**. Clients only ever see **Oz Leads**. Oz texts people on Signal House. Replies sort themselves. A person qualifies a Yes before it becomes a client lead.

GoHighLevel is not used. There is no GHL API, sync, or temporary shortcut.

Two businesses live in one staff app:

| Side | Who we text | Win |
| --- | --- | --- |
| Contractors (B2B) | Contractors and trades | They say Yes. Staff confirm, then create a client account. |
| Homeowners (B2C) | Homeowners in zips a client cares about | They say Yes. Staff qualify, then deliver into that client’s Oz Leads portal only. |

## Two portals

| Who | URL | Cookie |
| --- | --- | --- |
| Staff (SAM) | `/staff/login` then `/staff/...` | `sam_staff_session` |
| Clients (Oz Leads) | `/portal/login` then `/portal/...` | `ozleads_client_session` |

There is no shared login and no Staff/Client tab. Share the Oz Leads URL separately. A staff cookie never opens the client home, and a client cookie never opens SAM. Each side redirects to its own login.

Older cookies `oz_session`, `sam_session`, `oz_portal`, and `sam_portal` are still read until they expire. Sign-out clears the current name and the older names.

Client pages say Oz Leads. The client nav is Today, History, and Account.

## Staff nav

Fixed left sidebar. Groups expand to bullet links. A leaf loads the main panel.

- Contractors → Campaigns, No reply, Yes, Suppressed, Other
- Homeowners → Campaigns, No reply, Yes, Suppressed, Other
- Clients
- Costs
- Settings
- Sales (admin) → Pipeline, Companies

Light or dark only. The switch is at the bottom of the sidebar and is stored in this browser. On a narrow screen the sidebar is a drawer opened with Menu.

## Run it

Node 20+. The app listens on port 3001.

```bash
cd crm
npm install
cp .env.example .env
```

Put a password in `.env` before seeding. Do not commit that file.

```bash
# Sample staff and client logins. 8+ characters. You choose it.
SEED_DEMO_PASSWORD="..."

# Production admin, created when no staff exist. Example:
STAFF_BOOTSTRAP_EMAIL="hqzteam@pm.me"
STAFF_BOOTSTRAP_PASSWORD="..."
```

```bash
npm run db:seed
npm run dev          # http://127.0.0.1:3001
```

The first query creates `crm/.data/pglite` and applies `migrations/*.sql`. `npm run db:seed` replaces local demo data when `SEED_DEMO_PASSWORD` is set. `SEED_IF_EMPTY=1` (used by `npm run build`) does nothing when staff already exist, so a rebuild does not wipe live rows. On an empty database, build creates the bootstrap admin when both `STAFF_BOOTSTRAP_EMAIL` and `STAFF_BOOTSTRAP_PASSWORD` are set. If that password is not set, the first sign-in as `hqzteam@pm.me` saves the password you type.

```bash
npm run typecheck
npm run db:reset
npm run build && npm start
```

### Click demo

Sign in at http://127.0.0.1:3001/staff/login as `hqzteam@pm.me` and the password you choose. The first sign-in saves it. Sample staff `partner@ozgrowthco.com` uses `SEED_DEMO_PASSWORD` when that is set.

1. Open Contractors → Yes. Priya Nair replied Yes. Create client only after you confirm.
2. Open Homeowners → Yes. Helen Homeowner replied Yes and is not in a portal yet. Qualify and deliver. She lands on Brightpath only.
3. Sign out. Open http://127.0.0.1:3001/portal/login as `client@brightpath.example` (same demo password). Today shows Brightpath leads, including Helen after you deliver her.
4. Sign out and open the portal as `client@northline.example`. Helen is not there.
5. Homeowners → Suppressed shows Noah Stop. STOP does not create a lead.
6. Use Light / Dark at the bottom of the sidebar. Expand Contractors to see the bullet links.

Other sample staff use the same demo password: `closer@`, `setter@`, `ops@`, `leah@`, `jordan@`, `rafael@`, `priya@`, and `noah@ozgrowthco.com`.

Admin sees Sales. Closer, setter, and ops land on Contractors. Setter and ops can triage buckets, qualify a homeowner Yes, and queue the next round. Closer and admin map campaigns and create clients. Only an admin delivers over a full daily cap or past a phone that already belongs to another client.

## Reply buckets

Outbound copy lives on the campaign (`templateBody`). A short pitch plus an interest ask plus “reply No or STOP to unsubscribe” is the shape. The sentence in the form is a starting point, not the only copy.

`POST /api/webhooks/signalhouse` handles `MESSAGE_RECEIVED`. Ops can also pull recent inbound with the backfill button when `SIGNAL_HOUSE_API_KEY` is set.

| Reply | Bucket | What happens |
| --- | --- | --- |
| Yes, Y, or interested, short and exact. Template echoes such as “Reply YES” are ignored. | Yes | Conversation and phone stay visible. Follow-up stops. Nothing is delivered until a person qualifies it. |
| No | Suppressed | That campaign never texts them again. |
| STOP, unsubscribe, or cancel | Suppressed | Global. Never message that phone again. No deliverable lead. |
| No inbound after a send | No reply | Eligible for the next round after `roundIntervalDays`, up to `maxRounds`. |
| Anything else | Other | Staff triage. |

The same Signal House message id is stored once. Queue round builds the send list and marks those rows scheduled. It does not send SMS. When the API key is set, the response says send is still not wired.

A homeowner phone is exclusive: the first client to receive that Yes keeps it. A second delivery warns. An admin can override.

## Signal House webhook

1. In Signal House, create a webhook for `MESSAGE_RECEIVED`.
2. URL: `https://<your-host>/api/webhooks/signalhouse`
3. Copy the signing secret into `SIGNAL_HOUSE_WEBHOOK_SECRET`.
4. Leave `OZ_ALLOW_UNSIGNED_SIGNALHOUSE` unset in production. Locally it is `1` so fixtures can post without a signature.
5. Docs: https://docs.signalhouse.io/webhooks

When the secret is set, the route checks the HMAC (`t` and `v1` in `x-signalhouse-signature-v1`, or the older timestamp and signature headers) over `timestamp.rawBody`.

## Money

Whop checkout and webhooks gate entitlement. Card numbers are never stored. With both Whop keys empty and `OZ_DEV_ENTITLEMENT=1`, every active client can open Oz Leads. Once both Whop keys are set, the flag is ignored and the portal needs `whopEntitled`.

Signal House cost per lead is pulled when `SIGNAL_HOUSE_API_KEY` is set. Otherwise use a manual cost snapshot on the client.

## Environment

See `.env.example`.

| Name | Use |
| --- | --- |
| `DATABASE_URL` | Postgres URL for the hosted app. Locally, a missing URL or a non-postgres URL uses embedded Postgres in `crm/.data`. |
| `AUTH_SECRET` | HMAC for session cookies. At least 32 characters. |
| `STAFF_BOOTSTRAP_EMAIL` | Admin email created when no staff exist. Use `hqzteam@pm.me`. |
| `STAFF_BOOTSTRAP_PASSWORD` | Optional. When unset, the first sign-in as that email saves the password typed on the form. Never commit it. |
| `SEED_DEMO_PASSWORD` | Password for the sample logins above. Never commit it. |
| `SIGNAL_HOUSE_API_KEY` | Cost pulls and inbound backfill. |
| `SIGNAL_HOUSE_WEBHOOK_SECRET` | Verifies inbound webhooks. |
| `OZ_ALLOW_UNSIGNED_SIGNALHOUSE` | `1` only on a local machine. |
| `WHOP_API_KEY`, `WHOP_WEBHOOK_SECRET`, `WHOP_ACCOUNT_ID` | Billing. Leave empty locally. |
| `OZ_DEV_ENTITLEMENT` | Local portal access when Whop keys are empty. |
| `INTAKE_CORS_ORIGINS` | Origins allowed to post `/api/intake`. |

## With the marketing site

The public site in `site/` is a static export. Its contact form posts to `POST /api/intake`.

1. Start this app on port 3001.
2. From `site/`: `npm install && npm run dev` (port 3000).
3. Submit http://localhost:3000/contact/ . The dev form posts to `http://127.0.0.1:3001/api/intake` unless `NEXT_PUBLIC_CRM_URL` is set.
4. The submission is an unassigned deal at New lead, under Sales → Pipeline.

`INTAKE_CORS_ORIGINS` must include the site origin. A production site posts only when `NEXT_PUBLIC_CRM_URL` is the SAM origin.
