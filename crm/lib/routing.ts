import type { PackageIntent } from "@/lib/labels";

/**
 * Titles match site/lib/content.ts services, plus the two extra options on the contact form.
 * Unknown needs still create a lead; they route to General.
 */
const NEED_DEPARTMENT: Record<string, string> = {
  "Growth strategy & expansion": "sales",
  Sales: "sales",
  Marketing: "marketing",
  "Customer service & retention": "success",
  "Operations & systems": "operations",
  "A package (Launch, Grow or Scale)": "sales",
  "Not sure yet": "general",
};

const NAMED_PACKAGES = ["Launch", "Grow", "Scale"] as const;

function namedIn(text: string): PackageIntent | null {
  const hits = NAMED_PACKAGES.filter((name) => new RegExp(`\\b${name}\\b`, "i").test(text));
  return hits.length === 1 ? hits[0] : null;
}

export function departmentForNeed(need: string): string {
  return NEED_DEPARTMENT[need] ?? "general";
}

export function inferPackage(need: string, message: string): PackageIntent {
  // The stock "a package" option names all three. Only a single name in the message counts.
  if (need.startsWith("A package")) return namedIn(message) ?? "unknown";
  return namedIn(`${need}\n${message}`) ?? "unknown";
}
