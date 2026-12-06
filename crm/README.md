# OZ CRM

Private desk for OZ Business Solutions. It is the agency source of truth for companies, contacts, and deals. GoHighLevel is not used. SMS, a dialer, calendars, and funnels are later in-house work, not this desk.

Phase 1 is local: Next.js (App Router) + TypeScript, Prisma, and SQLite. No database server is required.

## Run it

Requires Node 20+.

```bash
cd crm
npm install
cp .env.example .env
npx prisma db push
npm run db:seed
npm run dev          # http://localhost:3001 or http://127.0.0.1:3001
```

Other scripts:

```bash
npm run typecheck
npm run db:reset     # drops the local SQLite file, recreates it, and seeds again
npm run build && npm start
```

The database file is `crm/prisma/dev.db` (gitignored). `DATABASE_URL="file:./dev.db"` is resolved from the Prisma schema folder.

### Sign in

| Email | Password | Who |
| --- | --- | --- |
| `partner@ozgrowthco.com` | `oz-partner-dev` | Samira Adel, partner, Sales |

The same dev password works for the other sample people (`leah@`, `jordan@`, `rafael@`, `priya@`, `noah@ozgrowthco.com`) so owner filters can be tried. Change `AUTH_SECRET` before this is hosted anywhere shared. Roles are stored. Phase 1 does not limit actions by role: anyone signed in can see and edit every deal.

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
- **Settings** — people and departments

Departments are seeded from `site/lib/contact.ts`: General, Sales, Client success, Support, Marketing, Operations. Marketing, Sales, Client success, and Operations are the working departments. General and Support are routing inboxes.

Deal stages: `new_lead` → `contacted` → `discovery_booked` → `audit_qualified` → `proposal_sent` → `won` or `lost`.

Marking a deal **won** writes an Engagement row (`package`, `stage` = `audit`). That row is a stub. Values are USD cents. There is no currency column in Phase 1.

## Environment

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Prisma URL. Local default `file:./dev.db`. |
| `AUTH_SECRET` | HMAC key for the session cookie. At least 32 characters. |
| `INTAKE_CORS_ORIGINS` | Comma-separated browser origins allowed to post the contact form. |

To use Postgres later, point `provider` in `prisma/schema.prisma` at `postgresql` and set `DATABASE_URL`. Phase 1 does not run Postgres.

## Left for later

Phase 2: the engagement is only a stub. Delivery work (Audit → Plan → Build → Run) and a task board are not built. Search for `TODO(phase-2)`.

GoHighLevel is out. There is no sync and this app does not call its API. Conversations, calendars, funnels, SMS, and a dialer are later slices of an in-house platform (Phase 3). Call recording is Phase 4. Sub-accounts are Phase 5.
