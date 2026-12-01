# GHL UI: Customer Replied YES → Oz Intake upsert (Outreach)

Tokens available in this environment **cannot** create or publish workflows via API (`401` agency, `403` OZINTAKE on Outreach, `401` GHL). Publish manually in the **Contractor Outreach** sub-account (`locationId` `JPhvIf48rkyXegExa8oO`).

## Trigger

1. **Automation → Workflows → Create workflow** (name: `BT800SR YES → Oz Intake`).
2. Trigger: **Customer Replied** → Channel **SMS** → Direction **Inbound**.

## Filter (yes / Y / interested)

3. Add **If/Else** or **Custom values** filter on **Message body**:
   - Branch A: body **equals** (case-insensitive) `yes`, `YES`, `Y`, `interested` (trim whitespace).
   - Branch B: body **contains** `interested` (optional longer replies).
   - Exclude bodies containing `Reply YES` (outbound template echo).

## Action: webhook upsert (Intake)

4. **Webhook** (POST) on match:
   - URL: `https://services.leadconnectorhq.com/contacts/upsert`
   - Headers:
     - `Authorization`: `Bearer <OZINTAKE location private token>`
     - `Version`: `2021-07-28`
     - `Content-Type`: `application/json`
     - `User-Agent`: `Mozilla/5.0`
   - JSON body (map contact phone from trigger):

```json
{
  "locationId": "tgnA4fLqfs8wiFUsmOh2",
  "phone": "{{contact.phone}}",
  "name": "{{contact.name}}",
  "source": "contractor-outreach-yes",
  "tags": [
    "replied-yes",
    "from-contractor-outreach",
    "to-call",
    "campaign-BT800SR"
  ]
}
```

5. Optional **internal notification** or **task** on Intake side (separate workflow in Oz Intake).

## Fallback

6. If webhook returns non-2xx, add a second branch **Create contact** in Intake manually or call `POST /contacts/` with the same body (workflow duplicate action).

## Handyman mirror (legacy inbox)

If replies still land in **Handyman** (`5oe6DvHfMd2FKjBIhPlB`), duplicate the same workflow there until numbers are fully on Outreach.

## Backlog

Run `oz-intake-yes-sync.py` (uses Signal House `v2.signalhouse.io` + Handyman conversation scan) after each send batch.