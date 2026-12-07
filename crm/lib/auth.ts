import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { can, homeFor, type Permission } from "@/lib/rbac";
import {
  LEGACY_PORTAL_COOKIES,
  LEGACY_SESSION_COOKIES,
  PORTAL_COOKIE,
  readCookie,
  readPortalSession,
  readSession,
  SESSION_COOKIE,
} from "@/lib/session";

export async function getCurrentUser() {
  const jar = await cookies();
  const session = readSession(readCookie(jar, [SESSION_COOKIE, ...LEGACY_SESSION_COOKIES]));
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    include: { department: true },
  });
  if (!user?.isActive) return null;
  return user;
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/staff/login");
  return user;
}

export async function requireStaff(permission: Permission) {
  const user = await requireUser();
  if (!can(user.role, permission)) redirect(homeFor(user.role));
  return user;
}

export async function requireApiStaff(permission: Permission) {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false as const, response: Response.json({ error: "Sign in required." }, { status: 401 }) };
  }
  if (!can(user.role, permission)) {
    return { ok: false as const, response: Response.json({ error: "You do not have access to that." }, { status: 403 }) };
  }
  return { ok: true as const, user };
}

export async function getPortalUser() {
  const jar = await cookies();
  const session = readPortalSession(readCookie(jar, [PORTAL_COOKIE, ...LEGACY_PORTAL_COOKIES]));
  if (!session) return null;
  const user = await prisma.clientUser.findUnique({
    where: { id: session.sub },
    include: { clientAccount: true },
  });
  if (!user?.isActive) return null;
  return user;
}

export async function requirePortalUser() {
  const user = await getPortalUser();
  if (!user) redirect("/portal/login");
  return user;
}
