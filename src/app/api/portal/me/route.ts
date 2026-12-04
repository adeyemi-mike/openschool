// Role-scoped portal data. Every query is scoped by the SESSION's school
// membership — a slug/school_id in the URL can never widen access.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const base = { role: user.role, fullName: user.fullName, email: user.email, schoolName: user.schoolName, schoolSlug: user.schoolSlug };

  // ---- Student: own profile + own results + school announcements -------
  if (user.role === "STUDENT") {
    const student = await db.student.findFirst({
      where: { userId: user.id, schoolId: user.schoolId! },
      include: { classRoom: true, results: { orderBy: { subject: "asc" } } },
    });
    if (!student) return NextResponse.json({ ...base, student: null });
    const announcements = await db.newsItem.findMany({
      where: { schoolId: user.schoolId!, isPublished: true },
      orderBy: { publishedAt: "desc" }, take: 5,
    });
    return NextResponse.json({
      ...base,
      student: {
        fullName: student.fullName,
        admissionNumber: student.admissionNumber,
        class: student.classRoom.name,
        results: student.results.map((r) => ({ subject: r.subject, term: r.term, score: r.score, grade: r.grade })),
      },
      announcements: announcements.map((a) => ({ id: a.id, title: a.title, body: a.body, publishedAt: a.publishedAt?.toISOString() ?? null })),
    });
  }

  // ---- Parent: ONLY the children linked to this account -----------------
  if (user.role === "PARENT") {
    const links = await db.parentChildLink.findMany({
      where: { parentUserId: user.id, schoolId: user.schoolId! },
      include: { student: { include: { classRoom: true, results: { orderBy: { subject: "asc" } } } } },
    });
    const announcements = await db.newsItem.findMany({
      where: { schoolId: user.schoolId!, isPublished: true },
      orderBy: { publishedAt: "desc" }, take: 5,
    });
    return NextResponse.json({
      ...base,
      children: links.map((l) => ({
        fullName: l.student.fullName,
        admissionNumber: l.student.admissionNumber,
        class: l.student.classRoom.name,
        results: l.student.results.map((r) => ({ subject: r.subject, term: r.term, score: r.score, grade: r.grade })),
      })),
      announcements: announcements.map((a) => ({ id: a.id, title: a.title, body: a.body, publishedAt: a.publishedAt?.toISOString() ?? null })),
    });
  }

  // ---- Teacher: own school's classes, students per class, own announcements ----
  if (user.role === "TEACHER") {
    const classes = await db.classRoom.findMany({
      where: { schoolId: user.schoolId! },
      include: { students: { select: { id: true, fullName: true, admissionNumber: true } } },
      orderBy: { name: "asc" },
    });
    const announcements = await db.newsItem.findMany({
      where: { schoolId: user.schoolId! },
      orderBy: { createdAt: "desc" }, take: 10,
    });
    return NextResponse.json({
      ...base,
      classes: classes.map((c) => ({ id: c.id, name: c.name, level: c.level, studentCount: c.students.length, students: c.students })),
      announcements: announcements.map((a) => ({ id: a.id, title: a.title, body: a.body, isPublished: a.isPublished, publishedAt: a.publishedAt?.toISOString() ?? null })),
    });
  }

  // ---- School admin: dashboard stats + enquiries count + audit -----------
  if (user.role === "SCHOOL_ADMIN") {
    const [studentCount, teacherCount, classCount, newEnquiries, website] = await Promise.all([
      db.student.count({ where: { schoolId: user.schoolId! } }),
      db.portalUser.count({ where: { schoolId: user.schoolId!, role: "TEACHER" } }),
      db.classRoom.count({ where: { schoolId: user.schoolId! } }),
      db.admissionEnquiry.count({ where: { schoolId: user.schoolId!, status: "new" } }),
      db.websiteProfile.findUnique({ where: { schoolId: user.schoolId! } }),
    ]);
    const audit = await db.auditLog.findMany({ where: { schoolId: user.schoolId! }, orderBy: { createdAt: "desc" }, take: 8 });
    return NextResponse.json({
      ...base,
      stats: { studentCount, teacherCount, classCount, newEnquiries },
      websiteStatus: website ? { publicationStatus: website.publicationStatus, onboardingStep: website.onboardingStep } : null,
      audit: audit.map((a) => ({ id: a.id, action: a.action, detail: a.detail, actorEmail: a.actorEmail, createdAt: a.createdAt.toISOString() })),
    });
  }

  // ---- Super admin: platform overview -----------------------------------
  if (user.role === "SUPER_ADMIN") {
    const schools = await db.school.findMany({
      where: { isActive: true },
      include: {
        website: { select: { publicationStatus: true, onboardingStep: true, primaryColor: true } },
        domains: { select: { id: true, domain: true, isVerified: true, isActive: true, verificationToken: true } },
        _count: { select: { students: true, portalUsers: true, enquiries: true } },
      },
      orderBy: { name: "asc" },
    });
    return NextResponse.json({
      ...base,
      platform: {
        schools: schools.map((s) => ({
          id: s.id,
          slug: s.slug,
          name: s.name,
          type: s.schoolType,
          websiteStatus: s.website?.publicationStatus ?? "none",
          onboardingStep: s.website?.onboardingStep ?? 0,
          primaryColor: s.website?.primaryColor ?? "#666666",
          domains: s.domains.map((d) => ({ id: d.id, domain: d.domain, isVerified: d.isVerified, isActive: d.isActive, verificationToken: d.verificationToken })),
          studentCount: s._count.students,
          userCount: s._count.portalUsers,
          enquiryCount: s._count.enquiries,
        })),
      },
    });
  }

  return NextResponse.json({ ...base });
}
