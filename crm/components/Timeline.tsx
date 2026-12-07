import Link from "next/link";
import { formatWhen } from "@/lib/format";
import { ACTIVITY_LABEL, type ActivityType } from "@/lib/labels";

export type TimelineItem = {
  id: string;
  type: ActivityType;
  body: string;
  createdAt: Date;
  createdByName: string | null;
  company?: { id: string; name: string } | null;
  dealId?: string | null;
  contact?: { id: string; name: string } | null;
};

export function Timeline({ items, showLinks = false }: { items: TimelineItem[]; showLinks?: boolean }) {
  if (items.length === 0) return <p className="muted">No activity yet.</p>;
  return (
    <ol className="timeline">
      {items.map((item) => (
        <li key={item.id}>
          <div className="timeline__meta">
            <time dateTime={item.createdAt.toISOString()}>{formatWhen(item.createdAt)}</time>
            <span>{ACTIVITY_LABEL[item.type]}</span>
            <span>{item.createdByName ?? "Website"}</span>
          </div>
          <p className="timeline__body">{item.body}</p>
          {showLinks ? (
            <p className="timeline__links">
              {item.company ? <Link href={`/staff/companies/${item.company.id}`}>{item.company.name}</Link> : null}
              {item.contact ? <Link href={`/contacts/${item.contact.id}`}>{item.contact.name}</Link> : null}
              {item.dealId ? <Link href={`/deals/${item.dealId}`}>Deal</Link> : null}
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
