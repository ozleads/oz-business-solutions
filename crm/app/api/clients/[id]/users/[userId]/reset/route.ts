import { requireApiStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { z } from "zod";

const schema = z.object({ password: z.string().min(8).max(200) });
type Context = { params: Promise<{ id: string; userId: string }> };

export async function POST(request: Request, context: Context) {
  const gate = await requireApiStaff("billing");
  if (!gate.ok) return gate.response;
  const { id, userId } = await context.params;
  const login = await prisma.clientUser.findFirst({ where: { id: userId, clientAccountId: id } });
  if (!login) return Response.json({ error: "That portal login was not found." }, { status: 404 });
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Send a new password." }, { status: 400 });
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: "Passwords need at least 8 characters." }, { status: 400 });
  await prisma.clientUser.update({ where: { id: userId }, data: { passwordHash: hashPassword(parsed.data.password) } });
  await audit({ actorType: "staff", actorId: gate.user.id, action: "client.portal_user", meta: { clientAccountId: id, clientUserId: userId, reset: true } });
  return Response.json({ ok: true });
}
