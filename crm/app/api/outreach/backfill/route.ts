import { requireApiStaff } from "@/lib/auth";
import { pullInbound } from "@/lib/outreach";

export async function POST() {
  const gate = await requireApiStaff("outreach");
  if (!gate.ok) return gate.response;
  const result = await pullInbound(gate.user.id);
  return Response.json(result);
}
