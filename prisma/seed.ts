// Seed the CREXAM reference implementation with demo tenants.
// NOTE: all schools, people and figures below are fictional demo data used to
// demonstrate multi-tenant behaviour. Real tenant data would come from the
// actual CREXAM schools table.

import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth";

const db = new PrismaClient();
const DEMO_PASSWORD = "Demo@1234";

function section(key: string, label: string, order: number, content: object, opts: { enabled?: boolean; mandatory?: boolean } = {}) {
  return {
    sectionKey: key,
    navLabel: label,
    displayOrder: order,
    isEnabled: opts.enabled ?? true,
    isMandatory: opts.mandatory ?? false,
    content: JSON.stringify(content),
  };
}

async function createSchool(data: {
  slug: string; name: string; abbreviation: string; motto: string; tagline: string;
  schoolType: string; address: string; city: string; country: string;
  contactEmail: string; contactPhone: string; whatsapp: string;
  website: Record<string, unknown>;
  sections: ReturnType<typeof section>[];
}) {
  return db.school.create({
    data: {
      slug: data.slug,
      name: data.name,
      abbreviation: data.abbreviation,
      motto: data.motto,
      tagline: data.tagline,
      schoolType: data.schoolType,
      address: data.address,
      city: data.city,
      country: data.country,
      contactEmail: data.contactEmail,
      contactPhone: data.contactPhone,
      whatsapp: data.whatsapp,
      onboardingAt: data.slug === "willowmere" ? null : new Date(),
      website: { create: data.website },
      sections: { create: data.sections },
    },
  });
}

async function main() {
  console.log("Seeding CREXAM demo tenants...");
  // Idempotent: clear in FK-safe order
  await db.auditLog.deleteMany();
  await db.session.deleteMany();
  await db.resultRecord.deleteMany();
  await db.parentChildLink.deleteMany();
  await db.student.deleteMany();
  await db.classRoom.deleteMany();
  await db.admissionEnquiry.deleteMany();
  await db.galleryItem.deleteMany();
  await db.newsItem.deleteMany();
  await db.schoolDomain.deleteMany();
  await db.websiteSection.deleteMany();
  await db.websiteProfile.deleteMany();
  await db.portalUser.deleteMany();
  await db.school.deleteMany();

  const pw = hashPassword(DEMO_PASSWORD);

  // ---------------- School A — Crestfield Academy (published, emerald) -----
  const crestfield = await createSchool({
    slug: "crestfield",
    name: "Crestfield Academy",
    abbreviation: "CA",
    motto: "Knowledge, Character, Service",
    tagline: "A nurturing learning community in the heart of the city",
    schoolType: "Nursery, Primary & Secondary",
    address: "14 Palm Grove Avenue, Independence Layout",
    city: "Enugu",
    country: "Nigeria",
    contactEmail: "info@crestfieldacademy.edu.ng",
    contactPhone: "+234 700 000 0001",
    whatsapp: "+234 700 000 0001",
    website: {
      siteTitle: "Crestfield Academy",
      tagline: "Knowledge, Character, Service",
      heroHeading: "Where curious minds become confident leaders",
      heroDescription:
        "Crestfield Academy is a nursery, primary and secondary school committed to academic excellence, strong moral character and joyful learning from the first day of class to the final bell.",
      heroPrimaryCta: "Apply for Admission",
      heroSecondaryCta: "Explore Academics",
      headingFont: "serif",
      primaryColor: "#2f7d5a",
      secondaryColor: "#1a5a40",
      accentColor: "#e9b44c",
      logoMark: "shield",
      heroImage: "gradient-1",
      seoTitle: "Crestfield Academy | Nursery, Primary & Secondary School",
      seoDescription:
        "Crestfield Academy offers nursery, primary and secondary education focused on academic excellence and character. Apply for admission online.",
      publicationStatus: "published",
      onboardingStep: 9,
    },
    sections: [
      section("about", "About", 1, {
        history:
          "Crestfield Academy opened in 2009 with three classrooms and a promise: that every child who walks through our gates deserves teaching that sees them, challenges them and celebrates them. Today the school spans nursery, primary and secondary sections on a green campus in Independence Layout.",
        mission:
          "To provide a safe, stimulating and inclusive learning environment where every pupil achieves academic excellence and grows in character.",
        vision:
          "To be a model community school whose graduates are confident, compassionate and capable of shaping a better society.",
        coreValues: [
          { title: "Integrity", description: "We tell the truth, keep our word and do the right thing even when no one is watching." },
          { title: "Curiosity", description: "We ask questions, explore ideas and love learning for its own sake." },
          { title: "Community", description: "We look after each other, our campus and our neighbours." },
        ],
        leadership: [
          { name: "Mrs. Adaeze Okonkwo", role: "Principal", bio: "Educator of 24 years; champions child-centred teaching and open-door leadership." },
          { name: "Mr. Tunde Bakare", role: "Head, Secondary Section", bio: "Mathematics specialist focused on strong STEM foundations." },
          { name: "Ms. Grace Effiong", role: "Head, Nursery & Primary", bio: "Early-years expert who believes play is serious work." },
        ],
        principalMessage: {
          title: "A message from the Principal",
          body:
            "Welcome to Crestfield Academy. Every child here is known by name and by story. We combine a rigorous curriculum with warmth, structure with freedom, and tradition with innovation. I invite you to visit us, meet our teachers and see the school in motion.",
        },
        facilities: [
          { name: "Science & Robotics Lab", description: "Two fully equipped laboratories for physics, chemistry, biology and robotics club." },
          { name: "School Library", description: "Over 6,000 titles, a reading garden and weekly story time for early years." },
          { name: "Sports Field", description: "Football, athletics and handball on a maintained grass pitch." },
          { name: "ICT Studio", description: "30-seat computer studio used for classes and the CBT examination hall." },
        ],
      }),
      section("academics", "Academics", 2, {
        intro:
          "Our curriculum blends the national curriculum with enrichment programmes that stretch every learner at their own pace.",
        approach:
          "Small class sizes, continuous assessment and structured feedback. Teachers track each learner's progress and communicate with parents every term.",
        levels: [
          { name: "Nursery (Creche – KG 2)", description: "Play-based early years foundation with phonics, numbers and social skills.", subjects: ["Phonics", "Numeracy", "Creative Play", "Rhymes"] },
          { name: "Primary 1 – 6", description: "Core primary programme preparing pupils for common entrance examinations.", subjects: ["English", "Mathematics", "Basic Science", "Social Studies", "Civic Education", "ICT"] },
          { name: "JSS 1 – 3", description: "Junior secondary with a broad subject base and vocational studies.", subjects: ["English", "Mathematics", "Basic Science & Tech", "Business Studies", "Agricultural Science", "Civic Education"] },
          { name: "SS 1 – 3", description: "Senior secondary in Science, Commercial and Arts tracks with WAEC/NECO preparation.", subjects: ["English", "Mathematics", "Physics", "Chemistry", "Biology", "Economics", "Literature", "Government"] },
        ],
        departments: [
          { name: "Sciences", description: "Laboratory-based teaching across physics, chemistry and biology." },
          { name: "Mathematics", description: "Problem-solving focus with maths club and olympiad training." },
          { name: "Languages", description: "English, French and Igbo with a strong reading culture." },
          { name: "Humanities", description: "History, government and civic education for informed citizens." },
        ],
      }),
      section("admissions", "Admissions", 3, {
        session: "2027/2028 Academic Session",
        classesAvailable: ["Creche", "KG 1", "KG 2", "Primary 1", "Primary 3", "Primary 5", "JSS 1", "SS 1"],
        requirements: [
          "Completed application form (online or at the school office)",
          "Birth certificate or declaration of age",
          "Two recent passport photographs",
          "Last report card from previous school (transfer pupils)",
        ],
        procedure: [
          { step: "1. Submit an application", detail: "Complete the online application on this page or collect a form at the school office." },
          { step: "2. Entrance assessment", detail: "Pupils sit an age-appropriate assessment; nursery applicants attend a friendly readiness session." },
          { step: "3. Interview", detail: "Successful applicants and their guardians are invited for a short interview with the head of section." },
          { step: "4. Offer & enrolment", detail: "Offers are sent by email; acceptance confirms a place once fees are paid." },
        ],
        requiredDocuments: ["Birth certificate", "2 passport photographs", "Immunisation record (early years)", "Previous report card"],
        entranceExamInfo: "Entrance assessments hold on selected Saturdays from 9:00am in the school hall.",
        deadlines: "Applications for 2027/2028 close on 31 July 2027. Spaces in Primary 1 and JSS 1 are limited.",
        feesNote: "Termly fees are published in the fee schedule at the school office; instalment plans are available on request.",
        scholarships: "Two merit scholarships are awarded each year to outstanding SS 1 entrants from the entrance assessment results.",
        faq: [
          { q: "Can I apply mid-year?", a: "Yes, subject to available spaces in the class you are applying for." },
          { q: "Is there a boarding option?", a: "No — Crestfield Academy is a day school." },
          { q: "Do you accept transfer students?", a: "Yes, with the last two report cards and a short placement assessment." },
        ],
        contactEmail: "admissions@crestfieldacademy.edu.ng",
        contactPhone: "+234 700 000 0001",
      }, { mandatory: true }),
      section("student-life", "Student Life", 4, {
        intro: "School days at Crestfield are full — clubs, sports, service and traditions the children remember for life.",
        clubs: [
          { name: "Robotics & Coding Club", description: "Builds, codes and competes in the annual inter-school robotics fair." },
          { name: "Debate & Literary Society", description: "Public speaking and inter-house debates every term." },
          { name: "Drama & Cultural Troupe", description: "Stage productions at the end-of-year festival." },
          { name: "Jet Club", description: "Young scientists running experiments, projects and quizzes." },
        ],
        activities: [
          { name: "Inter-house sports", description: "Termly athletics festival across four houses." },
          { name: "Excursions", description: "Curriculum-linked trips each term." },
          { name: "Community service", description: "Class-led outreach to the local community." },
        ],
        sports: "Football, athletics, table tennis and handball with trained coaches.",
      }),
      section("parents", "Parents", 5, {
        intro: "Parents are partners. Between the CREXAM parent portal, termly meetings and an open office, you will always know how your child is doing.",
        communication:
          "Results, announcements and fee reminders are delivered through the CREXAM parent portal. Parents can also reach section heads directly during office hours.",
        calendar:
          "The term calendar is shared at the start of each term and mirrored in the portal announcements.",
      }),
      section("news", "News", 6, { intro: "Announcements and stories from around the school." }),
      section("gallery", "Gallery", 7, { intro: "A glimpse of everyday life at Crestfield Academy." }),
      section("contact", "Contact", 8, {
        officeHours: "Monday – Friday, 7:30am – 4:00pm (during term time).",
        note: "Visits are welcome; please call ahead to book a campus tour.",
      }, { mandatory: true }),
      section("home-extras", "Home extras", 99, {
        introduction:
          "From the creche to SS 3, Crestfield Academy pairs high expectations with genuine care — a school where children are known, challenged and happy.",
        features: [
          { title: "Small classes", description: "A 1:18 teacher ratio so no learner is invisible." },
          { title: "Proven academics", description: "Consistent distinction results in common entrance, WAEC and NECO examinations." },
          { title: "Character first", description: "A values programme woven through school life." },
          { title: "Safe campus", description: "CCTV, trained guards and a strict pick-up protocol." },
        ],
        stats: [
          { label: "Pupils enrolled", value: "480" },
          { label: "Teaching staff", value: "43" },
          { label: "Founded", value: "2009" },
        ],
        testimonials: [
          { name: "Mrs. Chidinma Eze", role: "Parent, Primary 4 & JSS 2", quote: "The teachers know my children individually. Reports are honest, kind and specific." },
          { name: "Mr. Emeka Ubaka", role: "Parent, SS 3", quote: "From JS1 my son became organised and confident. The portal shows his results before I even ask." },
        ],
        admissionAnnouncement: "Applications for the 2027/2028 session are open — early applications are encouraged.",
      }),
    ],
  });

  await db.newsItem.createMany({
    data: [
      { schoolId: crestfield.id, title: "2027/2028 admissions now open", body: "Applications are now open for the 2027/2028 academic session for Creche through SS 1. Apply directly through the Admissions page — the online form takes about ten minutes.", category: "Admissions", isPublished: true, publishedAt: new Date("2026-11-20") },
      { schoolId: crestfield.id, title: "Inter-house sports festival holds 12 February 2027", body: "The termly inter-house athletics festival takes place on the main field from 8:00am. Parents are welcome; houses should confirm kit with class teachers.", category: "Sports", isPublished: true, publishedAt: new Date("2026-11-08") },
      { schoolId: crestfield.id, title: "Robotics club wins regional fair", body: "The Crestfield Robotics & Coding Club placed first at the regional schools robotics fair with their line-following rover. Congratulations to the team and Mr. Bakare.", category: "Achievement", isPublished: true, publishedAt: new Date("2026-10-15") },
      { schoolId: crestfield.id, title: "PTA meeting minutes — draft", body: "Draft minutes pending approval; not yet published.", category: "Administration", isPublished: false },
    ],
  });

  await db.galleryItem.createMany({
    data: [
      { schoolId: crestfield.id, title: "Morning assembly", caption: "The whole school gathers every morning.", category: "Campus Life", gradientFrom: "#2f7d5a", gradientTo: "#1a5a40", displayOrder: 1 },
      { schoolId: crestfield.id, title: "Science laboratory", caption: "SS 1 physics practical.", category: "Academics", gradientFrom: "#1a5a40", gradientTo: "#0f3d2b", displayOrder: 2 },
      { schoolId: crestfield.id, title: "Reading garden", caption: "Library reading corner.", category: "Library", gradientFrom: "#e9b44c", gradientTo: "#b97f2f", displayOrder: 3 },
      { schoolId: crestfield.id, title: "Inter-house sports", caption: "Sprints on sports day.", category: "Sports", gradientFrom: "#e9b44c", gradientTo: "#8a6a25", displayOrder: 4 },
      { schoolId: crestfield.id, title: "Robotics fair", caption: "The winning rover.", category: "STEM", gradientFrom: "#2f7d5a", gradientTo: "#3e3e3e", displayOrder: 5 },
      { schoolId: crestfield.id, title: "Cultural day", caption: "Dance troupe finale.", category: "Culture", gradientFrom: "#8a6a25", gradientTo: "#2f7d5a", displayOrder: 6 },
    ],
  });

  await db.schoolDomain.create({
    data: {
      schoolId: crestfield.id,
      domain: "crestfieldacademy.edu.ng",
      isVerified: true,
      verificationToken: "creexam-verify-demo-1",
      isActive: true,
      verifiedAt: new Date("2026-09-01"),
      activatedAt: new Date("2026-09-01"),
    },
  });

  // ---------------- School B — Harborlight College (published, amber) --------
  const harborlight = await createSchool({
    slug: "harborlight",
    name: "Harborlight College",
    abbreviation: "HC",
    motto: "Light for Learning",
    tagline: "A modern secondary school with a STEM focus",
    schoolType: "Secondary",
    address: "5 Marina Boulevard",
    city: "Lagos",
    country: "Nigeria",
    contactEmail: "hello@harborlightcollege.edu.ng",
    contactPhone: "+234 700 000 0002",
    whatsapp: "+234 700 000 0002",
    website: {
      siteTitle: "Harborlight College",
      tagline: "Light for Learning",
      heroHeading: "A secondary school built for the next century",
      heroDescription:
        "Harborlight College is a secondary school with a STEM-focused curriculum, an entrepreneurship programme and a campus built for deep work — labs, studios and quiet corners.",
      heroPrimaryCta: "Start an Application",
      heroSecondaryCta: "Meet Our Teachers",
      headingFont: "sans",
      primaryColor: "#b45309",
      secondaryColor: "#7c3a06",
      accentColor: "#0d9488",
      logoMark: "arch",
      heroImage: "gradient-2",
      seoTitle: "Harborlight College | STEM Secondary School",
      seoDescription: "Harborlight College is a STEM-focused secondary school with an entrepreneurship programme. Apply for admission online.",
      publicationStatus: "published",
      onboardingStep: 9,
    },
    sections: [
      section("about", "Our Story", 1, {
        history: "Founded in 2016 by a group of engineers and teachers, Harborlight College was built around one conviction: Nigerian teenagers deserve a secondary school that treats science, technology and entrepreneurship as first-class citizens.",
        mission: "To graduate problem-solvers who can build, argue and compute — and who carry their community with them.",
        vision: "To be West Africa's most trusted STEM secondary school.",
        coreValues: [
          { title: "Rigour", description: "We do the hard version of the work." },
          { title: "Craft", description: "Good enough is not; we iterate." },
          { title: "Service", description: "Skills are for solving real problems for real people." },
        ],
        leadership: [
          { name: "Dr. Folake Adeyemi", role: "Provost", bio: "PhD in electrical engineering; left industry to teach teenagers." },
          { name: "Mr. Yusuf Danjuma", role: "Dean of Studies", bio: "Curriculum designer and mathematics olympiad coach." },
        ],
        principalMessage: { title: "From the Provost", body: "Come and see a school where students argue with evidence, prototype in the studio and take responsibility. We are building citizens of the technical world." },
        facilities: [
          { name: "Fabrication studio", description: "3D printers, CNC basics and electronics benches." },
          { name: "Computer lab", description: "Dual-boot lab doubling as the CBT examination hall." },
        ],
      }),
      section("academics", "Academics", 2, {
        intro: "A national-curriculum core with a STEM overlay: engineering notebooks, a coding strand from JSS 1 and design thinking in every subject.",
        approach: "Project-based units, portfolio assessment and external moderation.",
        levels: [
          { name: "JSS 1 – 3", description: "Junior secondary with daily coding and design technology.", subjects: ["English", "Mathematics", "Basic Science", "Computer Studies", "Design & Technology"] },
          { name: "SS 1 – 3", description: "Science and commercial tracks with a capstone enterprise project.", subjects: ["Physics", "Chemistry", "Further Maths", "Economics", "Technical Drawing"] },
        ],
        departments: [
          { name: "Computer Science", description: "Python, web fundamentals and robotics." },
          { name: "Engineering", description: "Electronics, mechanics and fabrication." },
          { name: "Enterprise", description: "Business modelling and the SS capstone." },
        ],
      }),
      section("admissions", "Admissions", 3, {
        session: "2027/2028 Academic Session",
        classesAvailable: ["JSS 1", "JSS 2", "SS 1"],
        requirements: [
          "Completed application form",
          "Birth certificate",
          "Primary 6 report cards (JSS 1 applicants)",
          "Transfer credentials (mid-entry applicants)",
        ],
        procedure: [
          { step: "1. Apply online", detail: "Submit the application form on this page." },
          { step: "2. Assessment", detail: "Entrance assessment in English, mathematics and reasoning." },
          { step: "3. Offer", detail: "Offers within two weeks of assessment." },
        ],
        requiredDocuments: ["Birth certificate", "Last two report cards", "2 photographs"],
        entranceExamInfo: "Assessments hold monthly on campus from February to July 2027 for the 2027/2028 intake.",
        deadlines: "JSS 1 applications for 2027/2028 close 31 July 2027.",
        feesNote: "See the published fee schedule; STEM lab fee included.",
        scholarships: "One full engineering scholarship per year for the top entrance score.",
        faq: [{ q: "Is boarding available?", a: "Yes — weekly boarding with a study timetable." }],
        contactEmail: "admissions@harborlightcollege.edu.ng",
        contactPhone: "+234 700 000 0002",
      }, { mandatory: true }),
      section("student-life", "Student Life", 4, {
        intro: "Builds, teams, journals and an annual demo day.",
        clubs: [
          { name: "Robotics Lab", description: "Competitive robotics team." },
          { name: "Astronomy Club", description: "Star nights on the rooftop." },
          { name: "Model UN", description: "Delegation to the Lagos MUN." },
        ],
        activities: [{ name: "Demo Day", description: "Every student ships something each year." }],
        sports: "Basketball, athletics and chess.",
      }, { enabled: true }),
      section("parents", "Parents", 5, {
        intro: "Weekly progress notes through the CREXAM parent portal and a live academic calendar.",
        communication: "Class teachers respond within 24 hours; the portal is the first channel.",
        calendar: "Term dates are published each term on this website and in the portal.",
      }),
      section("news", "News", 6, { intro: "College announcements." }),
      section("gallery", "Gallery", 7, { intro: "Life at Harborlight." }),
      section("contact", "Contact", 8, {
        officeHours: "Monday – Friday, 8:00am – 3:30pm.",
        note: "Campus tours hold on Thursdays.",
      }, { mandatory: true }),
      section("home-extras", "Home extras", 99, {
        introduction: "Small classes, serious labs and a culture where questions are the curriculum.",
        features: [
          { title: "1:1 devices", description: "Every student works with a laptop in class." },
          { title: "Studio culture", description: "Prototype, fail, iterate, ship." },
          { title: "Capstone enterprise", description: "SS 3 students build and defend a real venture." },
        ],
        stats: [
          { label: "Students", value: "310" },
          { label: "STEM teachers", value: "18" },
        ],
        testimonials: [], // unconfigured: hidden publicly, never invented
        admissionAnnouncement: "JSS 1 assessment dates for the 2027/2028 intake are published.",
      }),
    ],
  });

  await db.newsItem.createMany({
    data: [
      { schoolId: harborlight.id, title: "Demo Day 2027 date announced", body: "The annual Demo Day holds on 28 May 2027. Each SS cohort will present capstone projects to a panel of engineers and founders.", category: "Events", isPublished: true, publishedAt: new Date("2026-11-15") },
      { schoolId: harborlight.id, title: "New fabrication studio equipment installed", body: "Two additional 3D printers and an electronics bench were installed over the mid-term break.", category: "Campus", isPublished: true, publishedAt: new Date("2026-10-30") },
    ],
  });

  await db.galleryItem.createMany({
    data: [
      { schoolId: harborlight.id, title: "Robotics session", caption: "Weekend robotics lab.", category: "STEM", gradientFrom: "#b45309", gradientTo: "#7c3a06", displayOrder: 1 },
      { schoolId: harborlight.id, title: "Computer lab", caption: "Dual-boot lab.", category: "Academics", gradientFrom: "#7c3a06", gradientTo: "#4d2604", displayOrder: 2 },
      { schoolId: harborlight.id, title: "Astronomy night", caption: "Rooftop stargazing.", category: "Clubs", gradientFrom: "#0d9488", gradientTo: "#115e59", displayOrder: 3 },
      { schoolId: harborlight.id, title: "Demo Day stage", caption: "Capstone presentations.", category: "Events", gradientFrom: "#b45309", gradientTo: "#0d9488", displayOrder: 4 },
    ],
  });

  // requested but NOT verified domain for the domain-management demo:
  await db.schoolDomain.create({
    data: { schoolId: harborlight.id, domain: "harborlight-college.edu.ng", verificationToken: "creexam-verify-demo-2", isVerified: false, isActive: false },
  });

  // ---------------- School C — Willowmere School (DRAFT, for wizard) -------
  const willowmere = await createSchool({
    slug: "willowmere",
    name: "Willowmere School",
    abbreviation: "WS",
    motto: "Roots and Wings",
    tagline: "A village school with a global outlook",
    schoolType: "Primary",
    address: "1 School Lane, Off Mill Road",
    city: "Aba",
    country: "Nigeria",
    contactEmail: "office@willowmereschool.edu.ng",
    contactPhone: "+234 700 000 0003",
    whatsapp: "+234 700 000 0003",
    website: {
      siteTitle: "Willowmere School", // wizard is incomplete: this stays a draft
      heroHeading: "Roots and wings",
      primaryColor: "#9f1239",
      secondaryColor: "#6b0f2a",
      accentColor: "#db2777",
      logoMark: "star",
      publicationStatus: "draft",
      onboardingStep: 3, // mid-wizard
    },
    sections: [
      section("about", "About", 1, { history: "", mission: "", vision: "", coreValues: [], leadership: [], principalMessage: { title: "Principal's Message", body: "" }, facilities: [] }),
      section("academics", "Academics", 2, { intro: "", approach: "", levels: [], departments: [] }),
      section("admissions", "Admissions", 3, { session: "", classesAvailable: [], requirements: [], procedure: [], requiredDocuments: [], entranceExamInfo: "", deadlines: "", feesNote: "", scholarships: "", faq: [], contactEmail: "", contactPhone: "" }, { mandatory: true }),
      section("student-life", "Student Life", 4, { intro: "", clubs: [], activities: [], sports: "" }),
      section("parents", "Parents", 5, { intro: "", communication: "", calendar: "" }),
      section("news", "News", 6, { intro: "" }),
      section("gallery", "Gallery", 7, { intro: "" }),
      section("contact", "Contact", 8, { officeHours: "", note: "" }, { mandatory: true }),
      section("home-extras", "Home extras", 99, { introduction: "", features: [], stats: [], testimonials: [], admissionAnnouncement: "" }),
    ],
  });

  await db.galleryItem.create({
    data: { schoolId: willowmere.id, title: "The willow tree", caption: "The tree the school is named for.", category: "Campus", gradientFrom: "#9f1239", gradientTo: "#6b0f2a" },
  });

  // ---------------- Portal users --------------------------------------------
  const mkUser = (data: { schoolId: string | null; email: string; fullName: string; role: string }) =>
    db.portalUser.create({ data: { ...data, passwordHash: pw } });

  await mkUser({ schoolId: null, email: "super@creexam.app", fullName: "Platform Super Admin", role: "SUPER_ADMIN" });
  await mkUser({ schoolId: crestfield.id, email: "principal@crestfield.edu", fullName: "Mrs. Adaeze Okonkwo", role: "SCHOOL_ADMIN" });
  await mkUser({ schoolId: harborlight.id, email: "provost@harborlight.edu", fullName: "Dr. Folake Adeyemi", role: "SCHOOL_ADMIN" });
  await mkUser({ schoolId: willowmere.id, email: "head@willowmere.edu", fullName: "Mr. Daniel Nwosu", role: "SCHOOL_ADMIN" });
  await mkUser({ schoolId: crestfield.id, email: "teacher@crestfield.edu", fullName: "Mr. Tunde Bakare", role: "TEACHER" });
  await mkUser({ schoolId: harborlight.id, email: "teacher@harborlight.edu", fullName: "Mr. Yusuf Danjuma", role: "TEACHER" });

  // classes
  const caP5 = await db.classRoom.create({ data: { schoolId: crestfield.id, name: "Primary 5", level: "primary" } });
  const caJ2 = await db.classRoom.create({ data: { schoolId: crestfield.id, name: "JSS 2", level: "jss" } });
  const caS3 = await db.classRoom.create({ data: { schoolId: crestfield.id, name: "SS 3", level: "sss" } });
  const hcJ1 = await db.classRoom.create({ data: { schoolId: harborlight.id, name: "JSS 1", level: "jss" } });
  const wsP2 = await db.classRoom.create({ data: { schoolId: willowmere.id, name: "Primary 2", level: "primary" } });

  // students
  const mkStudent = (d: { schoolId: string; fullName: string; classId: string; adm: string }) =>
    db.student.create({ data: { schoolId: d.schoolId, fullName: d.fullName, classId: d.classId, admissionNumber: d.adm } });

  const chidinma = await mkStudent({ schoolId: crestfield.id, fullName: "Chidinma Eze", classId: caP5.id, adm: "CA/2020/018" });
  const somto = await mkStudent({ schoolId: crestfield.id, fullName: "Somto Eze", classId: caJ2.id, adm: "CA/2023/101" });
  const ada = await mkStudent({ schoolId: crestfield.id, fullName: "Adaora Obi", classId: caJ2.id, adm: "CA/2023/102" });
  const femi = await mkStudent({ schoolId: harborlight.id, fullName: "Femi Alade", classId: hcJ1.id, adm: "HC/2025/014" });
  await mkStudent({ schoolId: willowmere.id, fullName: "Ijeoma Nwosu", classId: wsP2.id, adm: "WS/2024/003" });

  // student login account for one crestfield student
  const studentUser = await mkUser({ schoolId: crestfield.id, email: "student@crestfield.edu", fullName: "Chidinma Eze", role: "STUDENT" });
  await db.student.update({ where: { id: chidinma.id }, data: { userId: studentUser.id } });

  // parent with two children at crestfield
  const parentUser = await mkUser({ schoolId: crestfield.id, email: "parent@crestfield.edu", fullName: "Mrs. Chidinma Eze", role: "PARENT" });
  await db.parentChildLink.createMany({
    data: [
      { schoolId: crestfield.id, parentUserId: parentUser.id, studentId: chidinma.id },
      { schoolId: crestfield.id, parentUserId: parentUser.id, studentId: somto.id },
    ],
  });
  const hlParent = await mkUser({ schoolId: harborlight.id, email: "parent@harborlight.edu", fullName: "Mr. & Mrs. Alade", role: "PARENT" });
  await db.parentChildLink.create({ data: { schoolId: harborlight.id, parentUserId: hlParent.id, studentId: femi.id } });

  // results
  const term = "First Term 2026/2027";
  const results = [
    { studentId: chidinma.id, name: "Chidinma Eze" },
    { studentId: somto.id, name: "Somto Eze" },
    { studentId: femi.id, name: "Femi Alade" },
  ];
  for (const r of results) {
    const rows = [
      { subject: "English", score: 82 }, { subject: "Mathematics", score: 76 },
      { subject: "Basic Science", score: 88 }, { subject: "Social Studies", score: 71 },
      { subject: "Civic Education", score: 90 }, { subject: "ICT", score: 85 },
    ];
    const schoolId = r.studentId === femi.id ? harborlight.id : crestfield.id;
    await db.resultRecord.createMany({
      data: rows.map((row) => ({
        schoolId,
        studentId: r.studentId,
        subject: row.subject,
        term,
        score: row.score,
        grade: row.score >= 75 ? "A" : row.score >= 65 ? "B" : row.score >= 55 ? "C" : "D",
      })),
    });
  }

  // one pre-existing enquiry to show the inbox populated
  await db.admissionEnquiry.create({
    data: {
      schoolId: crestfield.id,
      referenceCode: "CA-2026-K4TM2P",
      studentFirstName: "Kaine", studentLastName: "Adeyemi",
      studentDob: "2018-04", studentGender: "male",
      classApplied: "Primary 2",
      guardianName: "Mrs. Bisi Adeyemi", guardianEmail: "bisi.adeyemi@example.com",
      guardianPhone: "+234 800 000 0000", guardianRelationship: "Parent",
      previousSchool: "Little Steps Nursery",
      notes: "Asked about the bus route from GRA.",
      status: "new",
    },
  });

  console.log("Seed complete.");
  console.log(`Schools: crestfield (published) / harborlight (published) / willowmere (draft)`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => db.$disconnect());
