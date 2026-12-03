import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const domains = await db.schoolDomain.findMany({ select: { domain: true, isVerified: true, isActive: true, school: { select: { slug: true } } } });
console.log(JSON.stringify(domains, null, 1));
await db.$disconnect();
