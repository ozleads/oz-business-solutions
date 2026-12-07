import { requireApiStaff } from "@/lib/auth";
import { queueNextRound } from "@/lib/outreach";

type Context = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: Context) {
  const gate = await requireApiStaff("outreach");
  if (!gate.ok) return gate.response;
  const { id } = await context.params;
  const result = await queueNextRound(id, gate.user.id);
  if (!result.ok) return Response.json({ error: result.error }, { status: 404 });
  return Response.json(result);
}
