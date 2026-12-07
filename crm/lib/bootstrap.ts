import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";

/** Create the env admin when the staff table is empty. Never reads a password from the repo. */
export async function ensureStaffBootstrap() {
  const email = process.env.STAFF_BOOTSTRAP_EMAIL?.trim().toLowerCase() ?? "";
  const password = process.env.STAFF_BOOTSTRAP_PASSWORD ?? "";
  if (!email.includes("@") || password.length < 8) return { created: false as const };
  const existingStaff = await prisma.user.count();
  if (existingStaff > 0) return { created: false as const };
  const department = await prisma.department.upsert({
    where: { id: "sales" },
    update: {},
    create: {
      id: "sales",
      label: "Sales",
      purpose: "New projects, packages, quotes and booking a first call.",
      email: "sales@ozgrowthco.com",
    },
  });
  await prisma.user.create({
    data: {
      name: "OZ Team",
      email,
      passwordHash: hashPassword(password),
      role: "admin",
      departmentId: department.id,
    },
  });
  return { created: true as const };
}
