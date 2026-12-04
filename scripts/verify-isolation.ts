// Per-school row counts + cross-tenant leak check for the verification report.
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();

const schools = await db.school.findMany({ select: { id: true, slug: true, name: true } });
const perSchool = await Promise.all(schools.map(async (s) => {
  const [profile, sections, news, gallery, enquiries, media, users, domains, students] = await Promise.all([
    db.websiteProfile.count({ where: { schoolId: s.id } }),
    db.websiteSection.count({ where: { schoolId: s.id } }),
    db.newsItem.count({ where: { schoolId: s.id } }),
    db.galleryItem.count({ where: { schoolId: s.id } }),
    db.admissionEnquiry.count({ where: { schoolId: s.id } }),
    db.mediaAsset.count({ where: { schoolId: s.id } }),
    db.portalUser.count({ where: { schoolId: s.id } }),
    db.schoolDomain.count({ where: { schoolId: s.id } }),
    db.student.count({ where: { schoolId: s.id } }),
  ]);
  return { slug: s.slug, profile, sections, news, gallery, enquiries, media, users, domains, students };
}));

// Orphan check: every tenant-scoped row must reference a real school.
const schoolIds = new Set(schools.map((s) => s.id));
const orphans = {
  sections: await db.websiteSection.count({ where: { schoolId: { notIn: [...schoolIds] } } }),
  news: await db.newsItem.count({ where: { schoolId: { notIn: [...schoolIds] } } }),
  gallery: await db.galleryItem.count({ where: { schoolId: { notIn: [...schoolIds] } } }),
  enquiries: await db.admissionEnquiry.count({ where: { schoolId: { notIn: [...schoolIds] } } }),
  media: await db.mediaAsset.count({ where: { schoolId: { notIn: [...schoolIds] } } }),
};

console.log(JSON.stringify({ perSchool, orphans }, null, 2));
await db.$disconnect();
