import { createHmac, timingSafeEqual } from "crypto";

/** Staff sign-in. Legacy names are still read until those cookies expire. */
export const SESSION_COOKIE = "sam_staff_session";
export const LEGACY_SESSION_COOKIES = ["sam_session", "oz_session"] as const;

/** Client sign-in. Legacy names are still read until those cookies expire. */
export const PORTAL_COOKIE = "ozleads_client_session";
export const LEGACY_PORTAL_COOKIES = ["sam_portal", "oz_portal"] as const;

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

export function readCookie(
  source: { get(name: string): { value: string } | undefined },
  names: readonly string[],
): string | undefined {
  for (const name of names) {
    const value = source.get(name)?.value;
    if (value) return value;
  }
  return undefined;
}

export function authSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must be set to at least 32 characters.");
  }
  return secret;
}

type Payload = { sub: string; exp: number; kind?: "staff" | "client" };

function sign(payload: Payload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", authSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function read(token: string | undefined | null, now = Date.now()): Payload | null {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = createHmac("sha256", authSecret()).update(body).digest("base64url");
  const actualBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (actualBuf.length !== expectedBuf.length || !timingSafeEqual(actualBuf, expectedBuf)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as Partial<Payload>;
    if (!payload.sub || typeof payload.exp !== "number" || payload.exp < now) return null;
    return { sub: payload.sub, exp: payload.exp, kind: payload.kind };
  } catch {
    return null;
  }
}

export function signSession(userId: string, now = Date.now()): string {
  return sign({ sub: userId, exp: now + FOURTEEN_DAYS_MS, kind: "staff" });
}

/** Staff cookie. Tokens without a kind still count, so an older staff session keeps working. A client token never does. */
export function readSession(token: string | undefined | null, now = Date.now()): Payload | null {
  const payload = read(token, now);
  if (!payload || payload.kind === "client") return null;
  return payload;
}

export function signPortalSession(clientUserId: string, now = Date.now()): string {
  return sign({ sub: clientUserId, exp: now + FOURTEEN_DAYS_MS, kind: "client" });
}

export function readPortalSession(token: string | undefined | null, now = Date.now()): Payload | null {
  const payload = read(token, now);
  if (!payload || payload.kind !== "client") return null;
  return payload;
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: FOURTEEN_DAYS_MS / 1000,
  secure: process.env.NODE_ENV === "production",
};
