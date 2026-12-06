import { getPortalUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { isEntitled } from "@/lib/entitlement";
import { z } from "zod";

const schema = z.object({ status: z.enum(["viewed", "contacted"]) });
type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const user = await getPortalUser();
  if (!user) return Response.json({ error: "Sign in required." }, { status: 401 });
  if (!isEntitled(user.clientAccount)) {
    return Response.json({ error: "This account is not active." }, { status: 403 });
  }

  const { id } = await context.params;
  const lead = await prisma.lead.findFirst({ where: { id, clientAccountId: user.clientAccountId } });
  if (!lead) return Response.json({ error: "That lead was not found." }, { status: 404 });

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Send the lead update as JSON." }, { status: 400 });
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: "That update is not valid." }, { status: 400 });

  const allowedFrom = parsed.data.status === "viewed" ? ["delivered"] : ["delivered", "viewed"];
  if (!allowedFrom.includes(lead.status)) {
    return Response.json({ error: "That lead cannot be moved there." }, { status: 409 });
  }

  await prisma.lead.update({
    where: { id },
    data: {
      status: parsed.data.status,
      ...(parsed.data.status === "viewed" ? { viewedAt: new Date() } : {}),
    },
  });
  await audit({
    actorType: "client",
    actorId: user.id,
    action: "portal.lead",
    meta: { leadId: id, status: parsed.data.status },
  });
  return Response.json({ ok: true });
}
