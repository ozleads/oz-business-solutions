import { createHmac, timingSafeEqual } from "crypto";

export const SESSION_COOKIE = "oz_session";
const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

export function authSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must be set to at least 32 characters.");
  }
  return secret;
}

type Payload = { sub: string; exp: number };

export function signSession(userId: string, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ sub: userId, exp: now + FOURTEEN_DAYS_MS } satisfies Payload)).toString(
    "base64url",
  );
  const sig = createHmac("sha256", authSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function readSession(token: string | undefined | null, now = Date.now()): Payload | null {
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
    return { sub: payload.sub, exp: payload.exp };
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: FOURTEEN_DAYS_MS / 1000,
  secure: process.env.NODE_ENV === "production",
};
