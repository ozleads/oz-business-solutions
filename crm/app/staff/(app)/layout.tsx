import { AppShell } from "@/components/AppShell";
import { requireUser } from "@/lib/auth";
import type { Role } from "@/lib/labels";

export const dynamic = "force-dynamic";

export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <AppShell
      user={{
        name: user.name,
        email: user.email,
        role: user.role as Role,
        department: user.department.label,
      }}
    >
      {children}
    </AppShell>
  );
}
