import { requireApiStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { z } from "zod";

const schema = z.object({ body: z.string().trim().min(1).max(4000) });
type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const gate = await requireApiStaff("notes");
  if (!gate.ok) return gate.response;
  const { id } = await context.params;
  const account = await prisma.clientAccount.findUnique({ where: { id }, select: { id: true } });
  if (!account) return Response.json({ error: "That client was not found." }, { status: 404 });

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Send the note as JSON." }, { status: 400 });
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: "Write a note before saving." }, { status: 400 });

  const note = await prisma.staffNote.create({
    data: { clientAccountId: id, body: parsed.data.body, createdByUserId: gate.user.id },
  });
  return Response.json({ ok: true, noteId: note.id });
}
