"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PRIMARY = new Set(["/", "/clients", "/leads"]);

export function BottomNav({ links }: { links: { href: string; label: string }[] }) {
  const path = usePathname();
  const main = links.filter((link) => PRIMARY.has(link.href));
  const more = links.filter((link) => !PRIMARY.has(link.href));
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <nav className="bottom-nav" aria-label="Primary">
      {main.map((link) => (
        <Link key={link.href} href={link.href} className={active(link.href) ? "is-active" : undefined} aria-current={active(link.href) ? "page" : undefined}>
          {link.label}
        </Link>
      ))}
      {more.length > 0 ? (
        <details>
          <summary>More</summary>
          <ul>
            {more.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={active(link.href) ? "is-active" : undefined} aria-current={active(link.href) ? "page" : undefined}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </nav>
  );
}
