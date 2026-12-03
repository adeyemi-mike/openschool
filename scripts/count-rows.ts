// Count existing rows before/after the MediaAsset migration to prove
// that adding the media library does not lose any existing school data.
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();

const counts = {
  schools: await db.school.count(),
  profiles: await db.websiteProfile.count(),
  sections: await db.websiteSection.count(),
  news: await db.newsItem.count(),
  gallery: await db.galleryItem.count(),
  enquiries: await db.admissionEnquiry.count(),
  users: await db.portalUser.count(),
  domains: await db.schoolDomain.count(),
};

console.log(JSON.stringify(counts, null, 2));
await db.$disconnect();
