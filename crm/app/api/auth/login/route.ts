import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { homeFor } from "@/lib/rbac";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/session";
import { firstIssue, loginSchema } from "@/lib/validators";

async function readCredentials(request: Request): Promise<{ data: { email: string; password: string } | null; error: string | null }> {
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    try {
      const parsed = loginSchema.safeParse(await request.json());
      if (!parsed.success) return { data: null, error: firstIssue(parsed.error) };
      return { data: parsed.data, error: null };
    } catch {
      return { data: null, error: "Enter your email and password." };
    }
  }
  const form = await request.formData();
  const parsed = loginSchema.safeParse({
    email: form.get("email"),
    password: form.get("password"),
  });
  if (!parsed.success) return { data: null, error: firstIssue(parsed.error) };
  return { data: parsed.data, error: null };
}

export async function POST(request: Request) {
  const wantsJson = (request.headers.get("content-type") ?? "").includes("application/json");
  const { data, error } = await readCredentials(request);

  const redirectTo = (path: string) => {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "localhost:3001";
    const proto = request.headers.get("x-forwarded-proto") ?? "http";
    return NextResponse.redirect(`${proto}://${host}${path}`, 303);
  };

  const fail = (status: number, message: string) => {
    if (wantsJson) return Response.json({ error: message }, { status });
    return redirectTo("/login?error=1");
  };

  if (!data) return fail(400, error ?? "Enter your email and password.");

  const email = data.email.toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user?.isActive) return fail(401, "That email and password did not match.");
  if (!user.passwordHash.startsWith("scrypt$")) {
    if (data.password.length < 8) return fail(400, "Put a password of at least 8 characters in the password box. The first sign-in saves it.");
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: hashPassword(data.password) } });
  } else if (!verifyPassword(data.password, user.passwordHash)) {
    return fail(401, "That email and password did not match.");
  }

  const home = homeFor(user.role);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, signSession(user.id), sessionCookieOptions);
  if (wantsJson) return Response.json({ ok: true, home });
  return redirectTo(home);
}
