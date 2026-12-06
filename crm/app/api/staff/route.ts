import { requireApiStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { ROLES } from "@/lib/labels";
import { hashPassword } from "@/lib/password";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(1).max(160),
  email: z.string().trim().email().max(200),
  password: z.string().min(8).max(200),
  role: z.enum(ROLES),
  departmentId: z.string().trim().min(1),
});

export async function POST(request: Request) {
  const gate = await requireApiStaff("staff");
  if (!gate.ok) return gate.response;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Send the invite as JSON." }, { status: 400 });
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: "An invite needs a name, email, role, department, and a password of at least 8 characters." }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return Response.json({ error: "That email is already on the desk." }, { status: 409 });
  const department = await prisma.department.findUnique({ where: { id: parsed.data.departmentId } });
  if (!department) return Response.json({ error: "Choose a department." }, { status: 400 });

  const user = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email,
      passwordHash: hashPassword(parsed.data.password),
      role: parsed.data.role,
      departmentId: department.id,
    },
  });
  await audit({ actorType: "staff", actorId: gate.user.id, action: "staff.invite", meta: { userId: user.id, role: user.role } });
  return Response.json({ ok: true, userId: user.id });
}
