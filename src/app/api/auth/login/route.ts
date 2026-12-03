import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyPassword, createSession, rateLimit, clientIp } from "@/lib/auth";
import { LoginSchema } from "@/lib/schemas";
import { writeAudit } from "@/lib/tenant";

export async function POST(req: Request) {
  const ip = clientIp(req);
  if (!rateLimit(`login:${ip}`, 12, 60_000 * 10)) {
    return NextResponse.json({ error: "Too many attempts. Please wait and try again." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email address and password." }, { status: 400 });
  }
  const { email, password, schoolSlug } = parsed.data;

  const user = await db.portalUser.findUnique({ where: { email: email.toLowerCase() }, include: { school: true } });
  if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
    return NextResponse.json({ error: "Incorrect email or password." }, { status: 401 });
  }

  // Tenant-aware portal entry: when a user signs in from a school-specific
  // website, we verify server-side that the account belongs to THAT school.
  let tenantOk = true;
  let tenantName: string | null = null;
  if (schoolSlug) {
    const school = await db.school.findUnique({ where: { slug: schoolSlug } });
    tenantName = school?.name ?? null;
    if (!school || user.schoolId !== school.id) {
      tenantOk = false;
    }
  }
  if (!tenantOk) {
    return NextResponse.json(
      {
        error: `This account does not belong to ${tenantName ?? "this school"}. Please use the account issued to you by your own school.`,
      },
      { status: 403 }
    );
  }

  await db.portalUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await createSession(user.id);
  await writeAudit(user.schoolId, user.email, "auth.login", `${user.role} signed in${schoolSlug ? ` via ${schoolSlug} portal entry` : ""}`);

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      schoolId: user.schoolId,
      schoolName: user.school?.name ?? null,
      schoolSlug: user.school?.slug ?? null,
    },
  });
}
