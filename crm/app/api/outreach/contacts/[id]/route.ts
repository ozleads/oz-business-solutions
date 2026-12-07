import { requireApiStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { createClientFromYes, deliverQualified } from "@/lib/outreach";
import { can } from "@/lib/rbac";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const gate = await requireApiStaff("outreach");
  if (!gate.ok) return gate.response;
  const { id } = await context.params;
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Send an action." }, { status: 400 });
  }
  const action = payload && typeof payload === "object" ? String((payload as { action?: string }).action ?? "") : "";
  if (action === "contacted") {
    const contact = await prisma.outreachContact.findUnique({ where: { id } });
    if (!contact) return Response.json({ error: "That contact was not found." }, { status: 404 });
    await prisma.outreachContact.update({ where: { id }, data: { staffContactedAt: new Date() } });
    await audit({ actorType: "staff", actorId: gate.user.id, action: "bucket_move", meta: { contactId: id, contacted: true } });
    return Response.json({ ok: true });
  }
  if (action === "create_client") {
    const manage = await requireApiStaff("campaigns");
    if (!manage.ok) return manage.response;
    const result = await createClientFromYes(id, manage.user.id);
    if (!result.ok) return Response.json({ error: result.error }, { status: 400 });
    return Response.json(result);
  }
  if (action === "deliver") {
    const override = Boolean(payload && typeof payload === "object" && (payload as { override?: boolean }).override);
    if (override && !can(gate.user.role, "staff")) {
      return Response.json({ error: "Only an admin can deliver over today’s cap." }, { status: 403 });
    }
    const result = await deliverQualified(id, gate.user.id, override);
    if (!result.ok) return Response.json({ error: result.error, cap: result.cap ?? false }, { status: result.cap ? 409 : 400 });
    return Response.json(result);
  }
  return Response.json({ error: "Unknown action." }, { status: 400 });
}
