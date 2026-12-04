"use client";

// Home page — composed entirely from the tenant's own configured content.
// Anything the school has not supplied is hidden, never invented.
import type { SiteBundle, AboutContent, AcademicsContent, HomeExtras, SiteMediaRef } from "@/lib/schemas";
import { Link, navigate } from "@/components/app/router";
import { heroStyle, LogoMark } from "@/components/site/procedural";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate } from "@/lib/client";
import { ArrowRight, Megaphone, Sparkles, Quote, Phone, Mail } from "lucide-react";

/** The tenant's uploaded hero image when set (desktop + mobile variants,
 *  cropped toward the admin's chosen focal point); null when unset → the
 *  approved procedural gradient is used instead. */
function HeroBackdrop({ media }: { media: { heroDesktop: SiteMediaRef | null; heroMobile: SiteMediaRef | null } | null | undefined }) {
  const desktop = media?.heroDesktop ?? null;
  if (!desktop) return null;
  const mobile = media?.heroMobile ?? desktop;
  const pos = { objectPosition: `${Math.round(desktop.focalX * 100)}% ${Math.round(desktop.focalY * 100)}%` };
  return (
    <picture>
      {mobile && mobile !== desktop && <source media="(max-width: 767px)" srcSet={mobile.mobileUrl ?? mobile.url} />}
      <img
        src={desktop.url}
        alt={desktop.alt ?? ""}
        className="absolute inset-0 w-full h-full object-cover"
        style={pos}
      />
    </picture>
  );
}

export function contentOf<T>(bundle: SiteBundle | null | undefined, key: string): T | null {
  const s = bundle?.sections?.find((x) => x.sectionKey === key);
  return s ? (s.content as unknown as T) : null;
}

export default function HomePage({ bundle }: { bundle: SiteBundle }) {
  const p = bundle.profile;
  const extras = contentOf<HomeExtras>(bundle, "home-extras");
  const academics = contentOf<AcademicsContent>(bundle, "academics");
  const about = contentOf<AboutContent>(bundle, "about");
  const hasAdmissions = bundle.sections.some((s) => s.sectionKey === "admissions");
  const hasNews = bundle.sections.some((s) => s.sectionKey === "news");
  const latestNews = bundle.news.slice(0, 3);

  return (
    <div>
      {/* ---- Hero (uploaded school image when set, approved gradient otherwise) ---- */}
      <section className="relative text-white overflow-hidden" style={heroStyle(p.primaryColor, p.secondaryColor, p.heroImage)}>
        <HeroBackdrop media={p.media} />
        {p.media?.heroDesktop && (
          <div className="absolute inset-0" style={{ background: `linear-gradient(100deg, ${p.primaryColor}E0 8%, ${p.secondaryColor ?? p.primaryColor}99 60%, transparent 100%)` }} aria-hidden />
        )}
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 py-20 sm:py-28">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3 mb-5">
              {p.media?.logo ? (
                <img src={p.media.logo.url} alt={p.media.logo.alt ?? "School logo"} className="w-9 h-9 object-contain rounded-sm" />
              ) : (
                <LogoMark mark={p.logoMark} color="#ffffff" className="w-9 h-9 opacity-95" />
              )}
              <span className="text-sm font-medium tracking-wide uppercase opacity-90">
                {p.siteTitle ?? bundle.name}
              </span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold leading-tight" style={{ fontFamily: "var(--sc-heading-font)" }}>
              {p.heroHeading ?? bundle.name}
            </h1>
            {p.heroDescription && (
              <p className="mt-5 text-base sm:text-lg leading-relaxed text-white/90 max-w-xl">{p.heroDescription}</p>
            )}
            <div className="mt-8 flex flex-wrap gap-3">
              <Button
                size="lg"
                className="bg-white text-neutral-900 hover:bg-white/90"
                onClick={() => hasAdmissions ? navigate(`/apply/${bundle.slug}`) : navigate(`/site/${bundle.slug}/admissions`)}
              >
                {p.heroPrimaryCta ?? "Apply for Admission"} <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden />
              </Button>
              {p.heroSecondaryCta && (
                <Button
                  size="lg" variant="outline" className="border-white/60 text-white hover:bg-white/10"
                  onClick={() => navigate(`/site/${bundle.slug}/academics`)}
                >
                  {p.heroSecondaryCta}
                </Button>
              )}
            </div>
            {bundle.motto && (
              <p className="mt-8 text-sm italic text-white/80">“{bundle.motto}”</p>
            )}
          </div>
        </div>
      </section>

      {/* ---- Admission announcement ---- */}
      {extras?.admissionAnnouncement && (
        <div className="border-b" style={{ background: "var(--sc-primary-soft)" }}>
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-3 flex items-center gap-3 text-sm">
            <Megaphone className="w-4 h-4 shrink-0" style={{ color: "var(--sc-primary)" }} aria-hidden />
            <p className="font-medium">{extras.admissionAnnouncement}</p>
            {hasAdmissions && (
              <button className="ml-auto underline underline-offset-4 font-medium" style={{ color: "var(--sc-primary)" }}
                onClick={() => navigate(`/apply/${bundle.slug}`)}>
                Apply now
              </button>
            )}
          </div>
        </div>
      )}

      {/* ---- Introduction + stats ---- */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-16">
        <div className="grid lg:grid-cols-[1fr_auto] gap-10 items-start">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold" style={{ fontFamily: "var(--sc-heading-font)", color: "var(--sc-primary)" }}>
              Welcome to {bundle.name}
            </h2>
            <p className="mt-4 text-muted-foreground leading-relaxed max-w-2xl">
              {extras?.introduction || about?.mission || p.heroDescription}
            </p>
            {about?.mission && extras?.introduction && (
              <p className="mt-3 text-muted-foreground leading-relaxed max-w-2xl">{about.mission}</p>
            )}
          </div>
          {extras && extras.stats && extras.stats.length > 0 && (
            <dl className="grid grid-cols-3 gap-3 min-w-[280px]">
              {extras.stats.slice(0, 3).map((s) => (
                <Card key={s.label} className="border" style={{ borderColor: "var(--sc-primary-border)" }}>
                  <CardContent className="p-4 text-center">
                    <dd className="text-2xl font-bold" style={{ color: "var(--sc-primary)" }}>{s.value}</dd>
                    <dt className="text-xs text-muted-foreground mt-1">{s.label}</dt>
                  </CardContent>
                </Card>
              ))}
            </dl>
          )}
        </div>
      </section>

      {/* ---- Features ---- */}
      {extras && extras.features && extras.features.length > 0 && (
        <section className="border-t bg-muted/30">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14">
            <h2 className="text-xl sm:text-2xl font-bold mb-8" style={{ fontFamily: "var(--sc-heading-font)" }}>Why families choose us</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {extras.features.map((f) => (
                <Card key={f.title}>
                  <CardContent className="p-5">
                    <Sparkles className="w-5 h-5 mb-3" style={{ color: "var(--sc-primary)" }} aria-hidden />
                    <h3 className="font-semibold text-sm">{f.title}</h3>
                    <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">{f.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ---- Academic programmes preview ---- */}
      {academics && academics.levels && academics.levels.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 sm:px-6 py-14">
          <div className="flex items-end justify-between gap-4 mb-8">
            <h2 className="text-xl sm:text-2xl font-bold" style={{ fontFamily: "var(--sc-heading-font)" }}>Our programmes</h2>
            <Link to={`/site/${bundle.slug}/academics`} className="text-sm font-medium flex items-center gap-1.5" style={{ color: "var(--sc-primary)" }}>
              View academics <ArrowRight className="w-3.5 h-3.5" aria-hidden />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {academics.levels.slice(0, 4).map((l) => (
              <Card key={l.name} className="border-t-4" style={{ borderColor: "var(--sc-primary)" }}>
                <CardContent className="p-5">
                  <h3 className="font-semibold">{l.name}</h3>
                  <p className="text-sm text-muted-foreground mt-1.5 line-clamp-3">{l.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* ---- News highlights ---- */}
      {hasNews && latestNews.length > 0 && (
        <section className="border-t bg-muted/30">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14">
            <div className="flex items-end justify-between gap-4 mb-8">
              <h2 className="text-xl sm:text-2xl font-bold" style={{ fontFamily: "var(--sc-heading-font)" }}>Latest news</h2>
              <Link to={`/site/${bundle.slug}/news`} className="text-sm font-medium flex items-center gap-1.5" style={{ color: "var(--sc-primary)" }}>
                All news <ArrowRight className="w-3.5 h-3.5" aria-hidden />
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {latestNews.map((n) => (
                <Card key={n.id} className="hover:shadow-sm transition-shadow overflow-hidden">
                  {n.media && (
                    <div className="h-40 bg-muted">
                      <img
                        src={n.media.mobileUrl ?? n.media.url}
                        alt={n.media.alt ?? n.title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                        style={{ objectPosition: `${Math.round(n.media.focalX * 100)}% ${Math.round(n.media.focalY * 100)}%` }}
                      />
                    </div>
                  )}
                  <CardContent className="p-5">
                    <Badge variant="secondary" className="mb-3 text-[11px]">{n.category}</Badge>
                    <h3 className="font-semibold leading-snug">{n.title}</h3>
                    <p className="text-sm text-muted-foreground mt-2 line-clamp-3">{n.body}</p>
                    <p className="text-xs text-muted-foreground mt-3">{formatDate(n.publishedAt ?? n.createdAt)}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ---- Testimonials (only if supplied) ---- */}
      {extras && extras.testimonials && extras.testimonials.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 sm:px-6 py-14">
          <h2 className="text-xl sm:text-2xl font-bold mb-8" style={{ fontFamily: "var(--sc-heading-font)" }}>What parents say</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {extras.testimonials.map((t) => (
              <Card key={t.name}>
                <CardContent className="p-6">
                  <Quote className="w-5 h-5 mb-3" style={{ color: "var(--sc-primary)" }} aria-hidden />
                  <blockquote className="text-sm leading-relaxed">{t.quote}</blockquote>
                  <p className="text-xs text-muted-foreground mt-4 font-medium">{t.name} · {t.role}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* ---- Contact CTA ---- */}
      <section className="border-t" style={{ background: "var(--sc-primary-soft)" }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold" style={{ fontFamily: "var(--sc-heading-font)" }}>Visit or get in touch</h2>
            <p className="text-sm text-muted-foreground mt-2 flex flex-wrap gap-x-5 gap-y-1">
              {bundle.contactPhone && <span className="inline-flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" aria-hidden />{bundle.contactPhone}</span>}
              {bundle.contactEmail && <span className="inline-flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" aria-hidden />{bundle.contactEmail}</span>}
              {bundle.address && <span>{[bundle.address, bundle.city, bundle.country].filter(Boolean).join(", ")}</span>}
            </p>
          </div>
          <Button onClick={() => navigate(`/site/${bundle.slug}/contact`)} className="shrink-0" style={{ background: "var(--sc-primary)" }}>
            Contact us <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden />
          </Button>
        </div>
      </section>
    </div>
  );
}
