import { requireApiStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { z } from "zod";

const schema = z.object({ isActive: z.boolean() });
type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const gate = await requireApiStaff("staff");
  if (!gate.ok) return gate.response;
  const { id } = await context.params;
  if (id === gate.user.id) return Response.json({ error: "You cannot change your own access." }, { status: 409 });

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Send the access change as JSON." }, { status: 400 });
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: "That access change is not valid." }, { status: 400 });

  const user = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!user) return Response.json({ error: "That person was not found." }, { status: 404 });
  await prisma.user.update({ where: { id }, data: { isActive: parsed.data.isActive } });
  await audit({
    actorType: "staff",
    actorId: gate.user.id,
    action: parsed.data.isActive ? "staff.activate" : "staff.deactivate",
    meta: { userId: id },
  });
  return Response.json({ ok: true });
}
