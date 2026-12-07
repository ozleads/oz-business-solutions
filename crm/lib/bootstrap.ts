import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";

export function bootstrapEmail(): string {
  return process.env.STAFF_BOOTSTRAP_EMAIL?.trim().toLowerCase() || "hqzteam@pm.me";
}

/** Save the first password for the bootstrap admin. A password already stored is left as it is. */
export async function claimUnsetBootstrapPassword(email: string, password: string) {
  if (email !== bootstrapEmail()) return { claimed: false as const };
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing?.passwordHash.startsWith("scrypt$")) return { claimed: false as const };
  if (password.length < 8) return { claimed: false as const, error: "Use at least 8 characters. This first sign-in saves the password." };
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
  const passwordHash = hashPassword(password);
  if (!existing) {
    await prisma.user.create({
      data: { name: "OZ Team", email, passwordHash, role: "admin", departmentId: department.id },
    });
  } else {
    await prisma.user.update({ where: { id: existing.id }, data: { passwordHash, isActive: true } });
  }
  return { claimed: true as const };
}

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
