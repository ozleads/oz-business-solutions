import { requireApiStaff } from "@/lib/auth";
import { addDealActivity } from "@/lib/mutations";
import { activitySchema, firstIssue } from "@/lib/validators";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const gate = await requireApiStaff("desk");
  if (!gate.ok) return gate.response;
  const user = gate.user;

  const { id } = await context.params;
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Send the activity as JSON." }, { status: 400 });
  }
  const parsed = activitySchema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: firstIssue(parsed.error) }, { status: 400 });

  const result = await addDealActivity(user, id, parsed.data);
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
  return Response.json({ ok: true, activityId: result.activityId });
}
