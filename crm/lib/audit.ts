import { prisma } from "@/lib/db";

export async function audit(input: {
  actorType: "staff" | "client" | "system";
  actorId?: string | null;
  action: string;
  meta?: Record<string, unknown>;
}) {
  await prisma.auditEvent.create({
    data: {
      actorType: input.actorType,
      actorId: input.actorId ?? null,
      action: input.action,
      meta: input.meta ? JSON.stringify(input.meta) : null,
    },
  });
}
