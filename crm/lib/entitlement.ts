type Account = { status: string; whopEntitled: boolean };

/**
 * Live Whop (both the API key and the webhook secret set) is the only entitlement source.
 * With those unset, OZ_DEV_ENTITLEMENT=1 treats every active client as entitled so the portal can be tried locally.
 */
export function whopIsLive(): boolean {
  return Boolean(process.env.WHOP_API_KEY && process.env.WHOP_WEBHOOK_SECRET);
}

export function devEntitlementEnabled(): boolean {
  return !whopIsLive() && process.env.OZ_DEV_ENTITLEMENT === "1";
}

export function isEntitled(account: Account): boolean {
  if (account.status !== "active") return false;
  if (devEntitlementEnabled()) return true;
  return account.whopEntitled;
}
