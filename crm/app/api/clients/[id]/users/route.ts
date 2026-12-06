import { requireApiStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(1).max(160),
  email: z.string().trim().email().max(200),
  password: z.string().min(8).max(200),
});
type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const gate = await requireApiStaff("billing");
  if (!gate.ok) return gate.response;
  const { id } = await context.params;
  const account = await prisma.clientAccount.findUnique({ where: { id }, select: { id: true } });
  if (!account) return Response.json({ error: "That client was not found." }, { status: 404 });

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Send the portal login as JSON." }, { status: 400 });
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: "Portal logins need a name, email, and a password of at least 8 characters." }, { status: 400 });

  const email = parsed.data.email.toLowerCase();
  const existing = await prisma.clientUser.findUnique({ where: { email } });
  if (existing) return Response.json({ error: "That portal email is already in use." }, { status: 409 });

  const user = await prisma.clientUser.create({
    data: {
      clientAccountId: id,
      name: parsed.data.name,
      email,
      passwordHash: hashPassword(parsed.data.password),
    },
  });
  await audit({
    actorType: "staff",
    actorId: gate.user.id,
    action: "client.portal_user",
    meta: { clientAccountId: id, clientUserId: user.id },
  });
  return Response.json({ ok: true, clientUserId: user.id });
}
