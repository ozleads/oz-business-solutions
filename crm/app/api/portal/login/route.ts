import { cookies } from "next/headers";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { PORTAL_COOKIE, sessionCookieOptions, signPortalSession } from "@/lib/session";
import { firstIssue, loginSchema } from "@/lib/validators";

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Enter your email and password." }, { status: 400 });
  }
  const parsed = loginSchema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: firstIssue(parsed.error) }, { status: 400 });

  const user = await prisma.clientUser.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
  if (!user?.isActive || !verifyPassword(parsed.data.password, user.passwordHash)) {
    return Response.json({ error: "That email and password did not match." }, { status: 401 });
  }

  await prisma.clientUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  const jar = await cookies();
  jar.set(PORTAL_COOKIE, signPortalSession(user.id), sessionCookieOptions);
  await audit({ actorType: "client", actorId: user.id, action: "portal.login", meta: { clientAccountId: user.clientAccountId } });
  return Response.json({ ok: true });
}
