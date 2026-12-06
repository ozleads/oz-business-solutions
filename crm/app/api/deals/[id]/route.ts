import { requireApiUser } from "@/lib/auth";
import { updateDeal } from "@/lib/mutations";
import { dealPatchSchema, firstIssue } from "@/lib/validators";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const user = await requireApiUser();
  if (!user) return Response.json({ error: "Sign in required." }, { status: 401 });

  const { id } = await context.params;
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Send the deal fields as JSON." }, { status: 400 });
  }
  const parsed = dealPatchSchema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: firstIssue(parsed.error) }, { status: 400 });

  const result = await updateDeal(user, id, parsed.data);
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
  return Response.json({ ok: true, dealId: result.dealId });
}
