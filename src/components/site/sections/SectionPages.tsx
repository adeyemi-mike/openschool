"use client";

// The shared section pages: every page is rendered from the tenant's own
// typed content; empty fields produce empty states, never invented content.
import type {
  SiteBundle, SiteMediaRef, AboutContent, AcademicsContent, AdmissionsContent,
  StudentLifeContent, ParentsContent,
} from "@/lib/schemas";
import { contentOf } from "@/components/site/sections/HomePage";
import { heroStyle } from "@/components/site/procedural";
import { Link, navigate } from "@/components/app/router";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { tileStyle } from "@/components/site/procedural";
import { formatDate } from "@/lib/client";
import {
  ArrowRight, GraduationCap, BookOpen, CheckCircle2, ClipboardList, FileText,
  Award, Mail, Phone, MapPin, Clock, MessageCircle, Users, Building2,
} from "lucide-react";

/** A cover image with the school's colour gradient beneath it for readability. */
function CoverPhoto({ media, className = "" }: { media: SiteMediaRef | null | undefined; className?: string }) {
  if (!media) return null;
  return (
    <img
      src={media.url}
      alt={media.alt ?? ""}
      className={className}
      loading="lazy"
      style={{ objectPosition: `${Math.round(media.focalX * 100)}% ${Math.round(media.focalY * 100)}%` }}
    />
  );
}

export function PageHero({ bundle, title, subtitle, coverMedia }: { bundle: SiteBundle; title: string; subtitle?: string; coverMedia?: SiteMediaRef | null }) {
  const p = bundle.profile;
  return (
    <section className="relative text-white overflow-hidden" style={heroStyle(p.primaryColor, p.secondaryColor, "gradient-3")}>
      {coverMedia && (
        <>
          <CoverPhoto media={coverMedia} className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0" style={{ background: `linear-gradient(90deg, ${p.primaryColor}E6 0%, ${p.secondaryColor ?? p.primaryColor}B8 100%)` }} aria-hidden />
        </>
      )}
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
        <h1 className="text-2xl sm:text-4xl font-bold" style={{ fontFamily: "var(--sc-heading-font)" }}>{title}</h1>
        {subtitle && <p className="mt-3 text-white/85 max-w-2xl leading-relaxed">{subtitle}</p>}
      </div>
    </section>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <p className="text-sm text-muted-foreground italic">{label}</p>
  );
}

// ---------------------------------------------------------------- About ----
export function AboutPage({ bundle }: { bundle: SiteBundle }) {
  const c = contentOf<AboutContent>(bundle, "about");
  return (
    <div>
      <PageHero bundle={bundle} title={bundle.sections.find((s) => s.sectionKey === "about")?.navLabel ?? "About"} subtitle={bundle.tagline ?? undefined} coverMedia={c?.coverMedia} />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 grid lg:grid-cols-3 gap-10">
        <div className="lg:col-span-2 grid gap-10">
          {c?.principalMessage?.body ? (
            <section>
              <h2 className="text-xl font-bold mb-3" style={{ fontFamily: "var(--sc-heading-font)", color: "var(--sc-primary)" }}>{c.principalMessage.title}</h2>
              <p className="leading-relaxed text-muted-foreground whitespace-pre-line">{c.principalMessage.body}</p>
            </section>
          ) : <EmptyState label="The principal's message has not been added yet." />}
          {c?.history && (
            <section>
              <h2 className="text-xl font-bold mb-3" style={{ fontFamily: "var(--sc-heading-font)", color: "var(--sc-primary)" }}>Our history</h2>
              <p className="leading-relaxed text-muted-foreground whitespace-pre-line">{c.history}</p>
            </section>
          )}
          <div className="grid sm:grid-cols-2 gap-4">
            {c?.mission && (
              <Card><CardContent className="p-5">
                <h3 className="font-semibold flex items-center gap-2"><GraduationCap className="w-4 h-4" style={{ color: "var(--sc-primary)" }} aria-hidden /> Our mission</h3>
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{c.mission}</p>
              </CardContent></Card>
            )}
            {c?.vision && (
              <Card><CardContent className="p-5">
                <h3 className="font-semibold flex items-center gap-2"><Award className="w-4 h-4" style={{ color: "var(--sc-primary)" }} aria-hidden /> Our vision</h3>
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{c.vision}</p>
              </CardContent></Card>
            )}
          </div>
          {c?.coreValues && c.coreValues.length > 0 && (
            <section>
              <h2 className="text-xl font-bold mb-4" style={{ fontFamily: "var(--sc-heading-font)", color: "var(--sc-primary)" }}>Core values</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {c.coreValues.map((v) => (
                  <Card key={v.title}><CardContent className="p-4">
                    <h3 className="font-medium text-sm">{v.title}</h3>
                    <p className="text-sm text-muted-foreground mt-1">{v.description}</p>
                  </CardContent></Card>
                ))}
              </div>
            </section>
          )}
        </div>
        <aside className="grid gap-6 content-start">
          {c?.leadership && c.leadership.length > 0 && (
            <section>
              <h2 className="font-semibold mb-3">Leadership</h2>
              <div className="grid gap-3">
                {c.leadership.map((l) => (
                  <Card key={l.name}><CardContent className="p-4 flex gap-3">
                    {l.portraitMedia ? (
                      <img
                        src={l.portraitMedia.thumbUrl ?? l.portraitMedia.url}
                        alt={l.portraitMedia.alt ?? `${l.name} portrait`}
                        className="w-14 h-14 rounded-full object-cover border shrink-0"
                        loading="lazy"
                        style={{ objectPosition: `${Math.round(l.portraitMedia.focalX * 100)}% ${Math.round(l.portraitMedia.focalY * 100)}%` }}
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-full grid place-items-center shrink-0 text-white" style={{ background: `linear-gradient(135deg, ${bundle.profile.primaryColor}, ${bundle.profile.secondaryColor ?? bundle.profile.primaryColor})` }}>
                        <span className="text-xs font-semibold">{l.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="font-medium text-sm">{l.name}</h3>
                      <p className="text-xs font-medium" style={{ color: "var(--sc-primary)" }}>{l.role}</p>
                      {l.bio && <p className="text-xs text-muted-foreground mt-1.5">{l.bio}</p>}
                    </div>
                  </CardContent></Card>
                ))}
              </div>
            </section>
          )}
          {c?.facilities && c.facilities.length > 0 && (
            <section>
              <h2 className="font-semibold mb-3">Facilities</h2>
              <ul className="grid gap-2 text-sm">
                {c.facilities.map((f) => (
                  <li key={f.name} className="flex items-start gap-2">
                    <Building2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--sc-primary)" }} aria-hidden />
                    <span><strong className="font-medium">{f.name}</strong>{f.description ? ` — ${f.description}` : ""}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ Academics ----
export function AcademicsPage({ bundle }: { bundle: SiteBundle }) {
  const c = contentOf<AcademicsContent>(bundle, "academics");
  return (
    <div>
      <PageHero bundle={bundle} title={bundle.sections.find((s) => s.sectionKey === "academics")?.navLabel ?? "Academics"} subtitle={c?.intro || undefined} coverMedia={c?.coverMedia} />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 grid gap-10">
        {c?.approach && (
          <section className="border-l-4 pl-5" style={{ borderColor: "var(--sc-primary)" }}>
            <h2 className="font-semibold mb-2">Our teaching approach</h2>
            <p className="text-muted-foreground leading-relaxed">{c.approach}</p>
          </section>
        )}
        {c?.levels && c.levels.length > 0 ? (
          <section>
            <h2 className="text-xl font-bold mb-5" style={{ fontFamily: "var(--sc-heading-font)", color: "var(--sc-primary)" }}>Programmes &amp; levels</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {c.levels.map((l) => (
                <Card key={l.name} className="border-t-4" style={{ borderColor: "var(--sc-primary)" }}>
                  <CardContent className="p-5">
                    <h3 className="font-semibold">{l.name}</h3>
                    <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">{l.description}</p>
                    {l.subjects && l.subjects.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {l.subjects.map((s) => <Badge key={s} variant="secondary" className="text-[11px] font-normal">{s}</Badge>)}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        ) : <EmptyState label="Academic programme details have not been added yet." />}
        {c?.departments && c.departments.length > 0 && (
          <section>
            <h2 className="text-xl font-bold mb-5" style={{ fontFamily: "var(--sc-heading-font)", color: "var(--sc-primary)" }}>Departments</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {c.departments.map((d) => (
                <Card key={d.name}><CardContent className="p-4">
                  <BookOpen className="w-4 h-4 mb-2" style={{ color: "var(--sc-primary)" }} aria-hidden />
                  <h3 className="font-medium text-sm">{d.name}</h3>
                  <p className="text-xs text-muted-foreground mt-1.5">{d.description}</p>
                </CardContent></Card>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------ Admissions ----
export function AdmissionsPage({ bundle }: { bundle: SiteBundle }) {
  const c = contentOf<AdmissionsContent>(bundle, "admissions");
  const apply = () => navigate(`/apply/${bundle.slug}`);
  return (
    <div>
      <PageHero bundle={bundle} title={bundle.sections.find((s) => s.sectionKey === "admissions")?.navLabel ?? "Admissions"}
        subtitle={c?.session ? `Admissions for the ${c.session} are open.` : undefined} coverMedia={c?.coverMedia} />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 grid gap-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border rounded-lg p-5" style={{ background: "var(--sc-primary-soft)" }}>
          <div>
            <h2 className="font-semibold">Apply online</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Submit an application in about ten minutes — you will receive a reference code on completion.
            </p>
          </div>
          <Button size="lg" onClick={apply} style={{ background: "var(--sc-primary)" }}>
            Start application <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden />
          </Button>
        </div>

        {c?.classesAvailable && c.classesAvailable.length > 0 && (
          <section>
            <h2 className="text-lg font-bold mb-3" style={{ color: "var(--sc-primary)" }}>Classes admitting this session</h2>
            <div className="flex flex-wrap gap-2">
              {c.classesAvailable.map((k) => <Badge key={k} className="text-sm font-medium" style={{ background: "var(--sc-primary-soft)", color: "var(--sc-primary)", borderColor: "var(--sc-primary-border)" }}>{k}</Badge>)}
            </div>
          </section>
        )}

        <div className="grid md:grid-cols-2 gap-x-10 gap-y-8">
          {c?.requirements && c.requirements.length > 0 && (
            <section>
              <h2 className="font-semibold mb-3 flex items-center gap-2"><ClipboardList className="w-4 h-4" style={{ color: "var(--sc-primary)" }} aria-hidden /> Application requirements</h2>
              <ul className="grid gap-2 text-sm text-muted-foreground">
                {c.requirements.map((r) => (
                  <li key={r} className="flex items-start gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--sc-primary)" }} aria-hidden /> {r}</li>
                ))}
              </ul>
            </section>
          )}
          {c?.procedure && c.procedure.length > 0 && (
            <section>
              <h2 className="font-semibold mb-3 flex items-center gap-2"><FileText className="w-4 h-4" style={{ color: "var(--sc-primary)" }} aria-hidden /> How to apply</h2>
              <ol className="grid gap-3 text-sm">
                {c.procedure.map((s) => (
                  <li key={s.step} className="flex gap-3">
                    <span className="font-medium" style={{ color: "var(--sc-primary)" }}>{s.step}</span>
                    <span className="text-muted-foreground">{s.detail}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>

        <div className="grid md:grid-cols-2 gap-x-10 gap-y-6 text-sm">
          {c?.entranceExamInfo && <p><strong className="font-semibold">Entrance assessment:</strong> <span className="text-muted-foreground">{c.entranceExamInfo}</span></p>}
          {c?.deadlines && <p><strong className="font-semibold">Deadlines:</strong> <span className="text-muted-foreground">{c.deadlines}</span></p>}
          {c?.requiredDocuments && c.requiredDocuments.length > 0 && (
            <p><strong className="font-semibold">Required documents:</strong> <span className="text-muted-foreground">{c.requiredDocuments.join(" · ")}</span></p>
          )}
          {c?.feesNote && <p><strong className="font-semibold">Fees:</strong> <span className="text-muted-foreground">{c.feesNote}</span></p>}
          {c?.scholarships && <p><strong className="font-semibold">Scholarships:</strong> <span className="text-muted-foreground">{c.scholarships}</span></p>}
        </div>

        {c?.faq && c.faq.length > 0 && (
          <section>
            <h2 className="text-lg font-bold mb-3" style={{ color: "var(--sc-primary)" }}>Frequently asked questions</h2>
            <Accordion type="single" collapsible>
              {c.faq.map((f, i) => (
                <AccordionItem key={f.q} value={`faq-${i}`}>
                  <AccordionTrigger className="text-sm text-left">{f.q}</AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground">{f.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </section>
        )}

        {(c?.contactEmail || c?.contactPhone || bundle.contactEmail || bundle.contactPhone) && (
          <Card><CardContent className="p-5 flex flex-col sm:flex-row gap-6 items-start text-sm">
            <span className="font-semibold flex items-center gap-2"><Mail className="w-4 h-4" aria-hidden /> Admission contact:</span>
            {c?.contactEmail && <span className="text-muted-foreground">{c.contactEmail}</span>}
            {c?.contactPhone && <span className="text-muted-foreground flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" aria-hidden />{c.contactPhone}</span>}
          </CardContent></Card>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------ Student Life ----
export function StudentLifePage({ bundle }: { bundle: SiteBundle }) {
  const c = contentOf<StudentLifeContent>(bundle, "student-life");
  return (
    <div>
      <PageHero bundle={bundle} title={bundle.sections.find((s) => s.sectionKey === "student-life")?.navLabel ?? "Student Life"} subtitle={c?.intro || undefined} coverMedia={c?.coverMedia} />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 grid gap-10">
        {(c?.clubs && c.clubs.length > 0) ? (
          <section>
            <h2 className="text-xl font-bold mb-5" style={{ fontFamily: "var(--sc-heading-font)", color: "var(--sc-primary)" }}>Clubs &amp; societies</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {c!.clubs.map((cl) => (
                <Card key={cl.name}><CardContent className="p-5">
                  <h3 className="font-semibold text-sm">{cl.name}</h3>
                  <p className="text-sm text-muted-foreground mt-1.5">{cl.description}</p>
                </CardContent></Card>
              ))}
            </div>
          </section>
        ) : <EmptyState label="Student life details have not been added yet." />}
        {c?.activities && c.activities.length > 0 && (
          <section>
            <h2 className="text-lg font-bold mb-4" style={{ color: "var(--sc-primary)" }}>Activities &amp; traditions</h2>
            <ul className="grid gap-2 text-sm sm:grid-cols-2">
              {c.activities.map((a) => (
                <li key={a.name} className="flex items-start gap-2">
                  <Users className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--sc-primary)" }} aria-hidden />
                  <span><strong className="font-medium">{a.name}</strong>{a.description ? ` — ${a.description}` : ""}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {c?.sports && (
          <p className="text-sm"><strong className="font-semibold">Sports:</strong> <span className="text-muted-foreground">{c.sports}</span></p>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Parents ----
export function ParentsPage({ bundle }: { bundle: SiteBundle }) {
  const c = contentOf<ParentsContent>(bundle, "parents");
  const apply = () => navigate("/login");
  return (
    <div>
      <PageHero bundle={bundle} title={bundle.sections.find((s) => s.sectionKey === "parents")?.navLabel ?? "Parents"} subtitle={c?.intro || undefined} />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 grid gap-8">
        <div className="grid md:grid-cols-2 gap-6">
          {c?.communication && (
            <Card><CardContent className="p-5">
              <h2 className="font-semibold text-sm mb-2">Communication</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">{c.communication}</p>
            </CardContent></Card>
          )}
          {c?.calendar && (
            <Card><CardContent className="p-5">
              <h2 className="font-semibold text-sm mb-2">Term calendar</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">{c.calendar}</p>
            </CardContent></Card>
          )}
        </div>
        <div className="border rounded-lg p-6" style={{ background: "var(--sc-primary-soft)" }}>
          <h2 className="font-semibold">CREXAM parent portal</h2>
          <p className="text-sm text-muted-foreground mt-1.5 max-w-xl">
            Results, announcements and records for your children are available in the parent portal.
            Sign in with the CREXAM account issued by {bundle.name}.
          </p>
          <Button className="mt-4" onClick={apply} style={{ background: "var(--sc-primary)" }}>
            Open parent portal <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden />
          </Button>
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------------- News ----
export function NewsPage({ bundle }: { bundle: SiteBundle }) {
  const news = bundle.news;
  return (
    <div>
      <PageHero bundle={bundle} title={bundle.sections.find((s) => s.sectionKey === "news")?.navLabel ?? "News"} subtitle="Announcements and stories from the school." />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 grid gap-5">
        {news.length === 0 && <EmptyState label="No announcements have been published yet." />}
        {news.map((n) => (
          <Card key={n.id} className={n.media ? "overflow-hidden" : ""}>
            <div className="grid sm:grid-cols-[1fr_auto]">
              {n.media && (
                <div className="sm:w-52 h-40 bg-muted">
                  <CoverPhoto media={n.media} className="w-full h-full object-cover" />
                </div>
              )}
              <CardContent className={`p-6 ${n.media ? "sm:col-start-1 sm:row-start-1" : ""}`}>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <Badge variant="secondary">{n.category}</Badge>
                  <time>{formatDate(n.publishedAt ?? n.createdAt)}</time>
                </div>
                <h2 className="text-lg font-semibold mt-2">{n.title}</h2>
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{n.body}</p>
              </CardContent>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ----------------------------------------------------------------- Gallery ----
export function GalleryPage({ bundle }: { bundle: SiteBundle }) {
  const items = bundle.gallery;
  return (
    <div>
      <PageHero bundle={bundle} title={bundle.sections.find((s) => s.sectionKey === "gallery")?.navLabel ?? "Gallery"} />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
        {items.length === 0 && <EmptyState label="No images have been published to the gallery yet." />}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((g) => (
            <figure key={g.id} className="rounded-lg overflow-hidden border">
              {g.media ? (
                <img
                  src={g.media.url}
                  alt={g.altText || g.media.alt || g.title}
                  className="w-full aspect-[4/3] object-cover"
                  loading="lazy"
                  style={{ objectPosition: `${Math.round(g.media.focalX * 100)}% ${Math.round(g.media.focalY * 100)}%` }}
                />
              ) : (
                <div className="aspect-[4/3]" style={tileStyle(g.gradientFrom, g.gradientTo)} role="img"
                  aria-label={`${g.title}${g.caption ? ` — ${g.caption}` : ""}`} />
              )}
              <figcaption className="p-3 text-sm">
                <span className="font-medium">{g.title}</span>
                {g.caption && <span className="text-muted-foreground"> — {g.caption}</span>}
                <Badge variant="secondary" className="ml-2 text-[10px]">{g.category}</Badge>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------- Contact ----
export function ContactPage({ bundle }: { bundle: SiteBundle }) {
  const c = contentOf<{ officeHours: string; note: string }>(bundle, "contact");
  const rows: { icon: React.ReactNode; label: string; value: string | null }[] = [
    { icon: <MapPin className="w-4 h-4" aria-hidden />, label: "Address", value: [bundle.address, bundle.city, bundle.country].filter(Boolean).join(", ") || null },
    { icon: <Mail className="w-4 h-4" aria-hidden />, label: "Email", value: bundle.contactEmail },
    { icon: <Phone className="w-4 h-4" aria-hidden />, label: "Telephone", value: bundle.contactPhone },
    { icon: <MessageCircle className="w-4 h-4" aria-hidden />, label: "WhatsApp", value: bundle.whatsapp },
    { icon: <Clock className="w-4 h-4" aria-hidden />, label: "Office hours", value: c?.officeHours || null },
  ];
  return (
    <div>
      <PageHero bundle={bundle} title={bundle.sections.find((s) => s.sectionKey === "contact")?.navLabel ?? "Contact"} subtitle={c?.note || "Reach the school office or plan a visit."} />
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-12">
        <Card><CardContent className="p-6">
          <dl className="grid gap-4">
            {rows.map((r) => (
              <div key={r.label} className="flex items-start gap-3">
                <span className="grid place-items-center w-9 h-9 rounded-lg shrink-0" style={{ background: "var(--sc-primary-soft)", color: "var(--sc-primary)" }}>{r.icon}</span>
                <div>
                  <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{r.label}</dt>
                  <dd className="text-sm mt-0.5">{r.value ?? <span className="text-muted-foreground italic">Not provided</span>}</dd>
                </div>
              </div>
            ))}
          </dl>
        </CardContent></Card>
      </div>
    </div>
  );
}
