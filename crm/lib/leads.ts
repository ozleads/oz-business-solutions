import { prisma } from "@/lib/db";
import { addDays, startOfZonedDay } from "@/lib/day";

const COUNTED = ["delivered", "viewed", "contacted"] as const;

export async function deliverDueLeads(account: { id: string; dailyLeadCap: number; timezone: string }) {
  const start = startOfZonedDay(account.timezone);
  const end = addDays(start, 1);
  const used = await prisma.lead.count({
    where: {
      clientAccountId: account.id,
      status: { in: [...COUNTED] },
      deliveredAt: { gte: start, lt: end },
    },
  });
  const room = Math.max(0, account.dailyLeadCap - used);
  if (room === 0) return 0;
  const queued = await prisma.lead.findMany({
    where: { clientAccountId: account.id, status: "queued" },
    orderBy: { createdAt: "asc" },
    take: room,
    select: { id: true },
  });
  if (queued.length === 0) return 0;
  await prisma.lead.updateMany({
    where: { id: { in: queued.map((lead) => lead.id) } },
    data: { status: "delivered", deliveredAt: new Date() },
  });
  return queued.length;
}

export async function countDeliveredInPeriod(clientAccountId: string, periodStart: Date, periodEnd: Date) {
  return prisma.lead.count({
    where: {
      clientAccountId,
      status: { in: [...COUNTED] },
      deliveredAt: { gte: periodStart, lte: periodEnd },
    },
  });
}

export type ImportedLead = {
  fullName: string;
  phone: string | null;
  email: string | null;
  city: string | null;
  state: string | null;
};

function cell(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed ? trimmed : null;
}

/** CSV with a header row: name, phone, email, city, state. Also accepts a JSON array of those fields. */
export function parseLeadImport(raw: string): { ok: true; leads: ImportedLead[] } | { ok: false; error: string } {
  const text = raw.trim();
  if (!text) return { ok: false, error: "Paste CSV or a JSON array of leads." };
  if (text.startsWith("[")) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { ok: false, error: "That JSON could not be read." };
    }
    if (!Array.isArray(parsed)) return { ok: false, error: "JSON import must be an array." };
    const leads: ImportedLead[] = [];
    for (const row of parsed) {
      if (!row || typeof row !== "object") return { ok: false, error: "Each JSON lead needs a name." };
      const record = row as Record<string, unknown>;
      const fullName = String(record.fullName ?? record.name ?? "").trim();
      if (!fullName) return { ok: false, error: "Each JSON lead needs a name." };
      leads.push({
        fullName,
        phone: cell(record.phone == null ? undefined : String(record.phone)),
        email: cell(record.email == null ? undefined : String(record.email)),
        city: cell(record.city == null ? undefined : String(record.city)),
        state: cell(record.state == null ? undefined : String(record.state)),
      });
    }
    return finish(leads);
  }

  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  const first = splitCsvLine(lines[0] ?? "").map((part) => part.toLowerCase());
  const header = first.includes("name") || first.includes("fullname") || first.includes("full_name");
  const rows = header ? lines.slice(1) : lines;
  const leads: ImportedLead[] = [];
  for (const line of rows) {
    const parts = splitCsvLine(line);
    const fullName = (parts[0] ?? "").trim();
    if (!fullName) continue;
    leads.push({
      fullName,
      phone: cell(parts[1]),
      email: cell(parts[2]),
      city: cell(parts[3]),
      state: cell(parts[4]),
    });
  }
  return finish(leads);
}

function finish(leads: ImportedLead[]): { ok: true; leads: ImportedLead[] } | { ok: false; error: string } {
  if (leads.length === 0) return { ok: false, error: "No leads were found in that import." };
  if (leads.length > 500) return { ok: false, error: "Import at most 500 leads at a time." };
  return { ok: true, leads };
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else quoted = !quoted;
    } else if (char === "," && !quoted) {
      cells.push(current);
      current = "";
    } else current += char;
  }
  cells.push(current);
  return cells;
}
