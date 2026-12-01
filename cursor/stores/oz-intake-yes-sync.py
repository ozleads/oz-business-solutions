#!/usr/bin/env python3
"""Backlog: inbound SMS YES replies (Signal House BT800SR + Handyman GHL) -> Oz Intake upsert.

Requires env: OZINTAKE, GHL, SIGNALHOUSE (trim newlines before use).

Usage:
  python3 oz-intake-yes-sync.py [--dry-run]
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

INTAKE_LOC = "tgnA4fLqfs8wiFUsmOh2"
OUTREACH_LOC = "JPhvIf48rkyXegExa8oO"
HANDYMAN_LOC = "5oe6DvHfMd2FKjBIhPlB"
GHL_BASE = "https://services.leadconnectorhq.com"
SH_BASE = "https://v2.signalhouse.io"
GROUP_ID = "G00004S9"

STRICT_YES = re.compile(
    r"^(?:(?:yes|y|interested)(?:[\s\.,!?]*)|(?:i\s*'?m\s+)?interested[\s\.,!?]*)$",
    re.IGNORECASE,
)


def tokens():
    return {
        "OZINTAKE": os.environ["OZINTAKE"].strip(),
        "GHL": os.environ["GHL"].strip(),
        "SIGNALHOUSE": os.environ["SIGNALHOUSE"].strip(),
    }


def http(token: str, method: str, url: str, body=None):
    headers = {
        "Authorization": f"Bearer {token}",
        "Version": "2021-07-28",
        "User-Agent": "Mozilla/5.0",
    }
    data = None
    if body is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(body).encode()
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            raw = resp.read().decode()
            return resp.status, json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            payload = json.loads(raw)
        except Exception:
            payload = {"raw": raw}
        return e.code, payload


def normalize_phone(p: str) -> str:
    digits = re.sub(r"\D", "", p or "")
    if len(digits) == 10:
        return "1" + digits
    return digits


def is_yes_reply(body: str) -> bool:
    if not body:
        return False
    t = body.strip()
    if len(t) > 48:
        return False
    if "Reply YES" in t or "tree removal contractors" in t:
        return False
    return bool(STRICT_YES.match(t))


def fetch_signalhouse_yeses(tok: str):
    found = {}
    page = 1
    while page <= 500:
        q = urllib.parse.urlencode(
            {
                "groupId": GROUP_ID,
                "direction": "INBOUND",
                "messageType": "SMS",
                "startDate": "2025-10-01",
                "endDate": "2026-12-31",
                "page": page,
                "pageSize": 100,
            }
        )
        status, rows = http(tok, "GET", f"{SH_BASE}/message?{q}")
        if status != 200 or not isinstance(rows, list) or not rows:
            break
        for row in rows:
            body = row.get("messageBody") or ""
            if not is_yes_reply(body):
                continue
            phone = normalize_phone(row.get("senderPhoneNumber", ""))
            if phone:
                found[phone] = {
                    "phone": phone,
                    "name": None,
                    "sourceLocation": OUTREACH_LOC,
                    "snippet": body.strip(),
                }
        if len(rows) < 100:
            break
        page += 1
    return found


def fetch_handyman_yeses(tok: str):
    """Scan recent Handyman threads (post-cutoff) for short inbound YES replies."""
    from datetime import datetime, timezone

    cutoff_ms = int(datetime(2026, 11, 30, tzinfo=timezone.utc).timestamp() * 1000)
    found = {}
    seen_conv = set()
    start_after = None
    while True:
        url = f"{GHL_BASE}/conversations/search?locationId={HANDYMAN_LOC}&limit=100&sort=desc"
        if start_after:
            url += f"&startAfterId={start_after}"
        status, data = http(tok, "GET", url)
        if status != 200:
            break
        convs = data.get("conversations") or []
        if not convs:
            break
        oldest = min((c.get("lastMessageDate") or 0) for c in convs)
        for c in convs:
            lmd = c.get("lastMessageDate") or 0
            if lmd < cutoff_ms:
                continue
            cid = c["id"]
            if cid in seen_conv:
                continue
            seen_conv.add(cid)
            body = c.get("lastMessageBody") or ""
            if (
                (c.get("lastMessageDirection") or "").lower() == "inbound"
                and is_yes_reply(body)
            ):
                phone = normalize_phone(c.get("phone", ""))
                if phone:
                    found[phone] = {
                        "phone": phone,
                        "name": c.get("contactName") or c.get("fullName"),
                        "sourceLocation": HANDYMAN_LOC,
                        "snippet": body.strip(),
                    }
                continue
            mstatus, mdata = http(
                tok, "GET", f"{GHL_BASE}/conversations/{cid}/messages?limit=30"
            )
            if mstatus != 200:
                continue
            msgs = (mdata.get("messages") or {}).get("messages") or []
            for m in msgs:
                if (m.get("direction") or "").lower() != "inbound":
                    continue
                if not is_yes_reply(m.get("body") or ""):
                    continue
                phone = normalize_phone(c.get("phone") or m.get("from") or "")
                if phone:
                    found[phone] = {
                        "phone": phone,
                        "name": c.get("contactName") or c.get("fullName"),
                        "sourceLocation": HANDYMAN_LOC,
                        "snippet": (m.get("body") or "").strip(),
                    }
        if oldest < cutoff_ms or len(convs) < 100:
            break
        start_after = convs[-1]["id"]
        time.sleep(0.05)
    return found


def intake_has_phone(tok: str, phone: str) -> bool:
    q = urllib.parse.quote(phone[-10:])
    status, data = http(
        tok, "GET", f"{GHL_BASE}/contacts/?locationId={INTAKE_LOC}&query={q}&limit=10"
    )
    if status != 200:
        return False
    for c in data.get("contacts") or []:
        if normalize_phone(c.get("phone", "")).endswith(phone[-10:]):
            tags = [t.lower() for t in (c.get("tags") or [])]
            if "replied-yes" in tags or "campaign-bt800sr" in tags:
                return True
            return True
    return False


def upsert_intake(tok: str, entry: dict) -> str:
    phone = entry["phone"]
    payload = {
        "locationId": INTAKE_LOC,
        "phone": f"+{phone}",
        "source": "contractor-outreach-yes",
        "tags": [
            "replied-yes",
            "from-contractor-outreach",
            "to-call",
            "campaign-BT800SR",
        ],
    }
    if entry.get("name"):
        payload["name"] = entry["name"]
    status, data = http(tok, "POST", f"{GHL_BASE}/contacts/upsert", payload)
    if status in (200, 201):
        return "upsert_ok"
    status2, _ = http(tok, "POST", f"{GHL_BASE}/contacts/", payload)
    if status2 in (200, 201):
        return "create_ok"
    return f"fail_{status}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    t = tokens()
    merged = {}
    merged.update(fetch_signalhouse_yeses(t["SIGNALHOUSE"]))
    merged.update(fetch_handyman_yeses(t["GHL"]))

    rows = []
    for phone, entry in sorted(merged.items()):
        already = intake_has_phone(t["OZINTAKE"], phone)
        if args.dry_run:
            status = "dry_run"
        else:
            status = upsert_intake(t["OZINTAKE"], entry)
        rows.append(
            {
                "phone": phone,
                "sourceLocation": entry["sourceLocation"],
                "alreadyInIntake": already,
                "upsertStatus": status,
                "snippet": entry.get("snippet"),
            }
        )
    print(json.dumps({"yesesProcessed": rows, "count": len(rows)}, indent=2))


if __name__ == "__main__":
    main()