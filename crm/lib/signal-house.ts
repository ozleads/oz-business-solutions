const BASE = "https://v2.signalhouse.io";

type HistoryRow = {
  entryType?: string;
  amount?: number;
  transactionType?: string;
};

export type SpendPull =
  | { configured: false }
  | { configured: true; messageSpendMicros: bigint; feeMicros: bigint }
  | { configured: true; error: string };

function isMessage(transactionType: string): boolean {
  return /sms|mms|rcs|message/i.test(transactionType);
}

/**
 * Sums Signal House wallet debits for one campaign.
 * GET /billing/wallet/transactionHistory on https://v2.signalhouse.io — amounts are microdollars.
 * SMS/MMS/RCS rows count as message spend. Other debits count as fees.
 */
export async function pullCampaignSpend(input: {
  groupId: string;
  campaignId: string;
  periodStart: Date;
  periodEnd: Date;
}): Promise<SpendPull> {
  const key = process.env.SIGNAL_HOUSE_API_KEY;
  if (!key) return { configured: false };

  let messageSpendMicros = 0n;
  let feeMicros = 0n;
  const startDate = input.periodStart.toISOString().slice(0, 10);
  const endDate = input.periodEnd.toISOString().slice(0, 10);

  for (let page = 1; page <= 20; page += 1) {
    const url = new URL("/billing/wallet/transactionHistory", BASE);
    url.searchParams.set("groupId", input.groupId);
    url.searchParams.set("campaignId", input.campaignId);
    url.searchParams.set("entryType", "DEBIT");
    url.searchParams.set("startDate", startDate);
    url.searchParams.set("endDate", endDate);
    url.searchParams.set("page", String(page));
    url.searchParams.set("limit", "1000");

    let response: Response;
    try {
      response = await fetch(url, { headers: { Authorization: `Bearer ${key}` } });
    } catch {
      return { configured: true, error: "Signal House could not be reached." };
    }
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 240);
      return { configured: true, error: `Signal House returned ${response.status}. ${detail}` };
    }
    const rows = (await response.json()) as HistoryRow[] | { error?: string };
    if (!Array.isArray(rows)) {
      return { configured: true, error: "Signal House did not return a transaction list." };
    }
    for (const row of rows) {
      if (row.entryType && row.entryType !== "DEBIT") continue;
      const amount = BigInt(Math.round(Number(row.amount ?? 0)));
      if (isMessage(row.transactionType ?? "")) messageSpendMicros += amount;
      else feeMicros += amount;
    }
    if (rows.length < 1000) break;
  }

  return { configured: true, messageSpendMicros, feeMicros };
}

export function cplMicros(messageSpendMicros: bigint, feeMicros: bigint, leadCount: number): bigint {
  if (leadCount <= 0) return 0n;
  return (messageSpendMicros + feeMicros) / BigInt(leadCount);
}

export function dollarsToMicros(raw: string): bigint | null {
  const cleaned = raw.trim().replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,6})?$/.test(cleaned)) return null;
  const [whole, fraction = ""] = cleaned.split(".");
  return BigInt(whole) * 1_000_000n + BigInt(fraction.padEnd(6, "0").slice(0, 6));
}

export function formatMicros(micros: bigint): string {
  const negative = micros < 0n;
  const abs = negative ? -micros : micros;
  const dollars = abs / 1_000_000n;
  const remainder = (abs % 1_000_000n).toString().padStart(6, "0").slice(0, 2);
  return `${negative ? "-" : ""}$${dollars.toString()}.${remainder}`;
}
