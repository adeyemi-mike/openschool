// Public directory of published school websites on the CREXAM platform.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const schools = await db.school.findMany({
    where: { isActive: true, website: { publicationStatus: "published" } },
    select: {
      slug: true,
      name: true,
      abbreviation: true,
      tagline: true,
      schoolType: true,
      city: true,
      country: true,
      website: { select: { primaryColor: true, secondaryColor: true, logoMark: true, publicationStatus: true } },
      domains: { where: { isVerified: true, isActive: true }, select: { domain: true } },
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({
    schools: schools.map((s) => ({
      slug: s.slug,
      name: s.name,
      abbreviation: s.abbreviation,
      tagline: s.tagline,
      schoolType: s.schoolType,
      city: s.city,
      country: s.country,
      primaryColor: s.website?.primaryColor ?? "#2f7d5a",
      secondaryColor: s.website?.secondaryColor ?? "#1a5a40",
      logoMark: s.website?.logoMark ?? "shield",
      customDomain: s.domains[0]?.domain ?? null,
    })),
  });
}
