"use client";

// SchoolWebsiteRenderer — the shared template engine entry. One component
// renders EVERY tenant site; only the resolved configuration differs.
import { useEffect, useMemo } from "react";
import { useApi } from "@/lib/client";
import { navigate, Link } from "@/components/app/router";
import type { SiteBundle } from "@/lib/schemas";
import HomePage from "@/components/site/sections/HomePage";
import {
  AboutPage, AcademicsPage, AdmissionsPage, StudentLifePage, ParentsPage,
  NewsPage, GalleryPage, ContactPage,
} from "@/components/site/sections/SectionPages";
import { LogoMark } from "@/components/site/procedural";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import {
  Menu, LogIn, GraduationCap, Users, BookOpen, ShieldCheck, Eye, Globe2, Building2,
} from "lucide-react";

const PORTALS = [
  { icon: GraduationCap, label: "Student Portal", desc: "Results & examinations" },
  { icon: Users, label: "Parent Portal", desc: "Your children's records" },
  { icon: BookOpen, label: "Teacher / Staff Portal", desc: "Classes & students" },
  { icon: ShieldCheck, label: "Administrator Portal", desc: "School administration" },
];

function NavLink({ to, label, active }: { to: string; label: string; active: boolean }) {
  return (
    <Link
      to={to}
      aria-current={active ? "page" : undefined}
      className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${active ? "text-white" : "text-white/85 hover:text-white"}`}
      style={active ? { background: "rgba(255,255,255,0.22)" } : undefined}
    >
      {label}
    </Link>
  );
}

export default function SchoolSiteView({ slug, page, preview }: { slug: string; page: string; preview?: boolean }) {
  const { data: bundle, error, loading } = useApi<SiteBundle>(`/api/public/site?slug=${encodeURIComponent(slug)}${preview ? "&preview=1" : ""}`);

  // Tenant SEO fields drive the document title + social preview meta tags
  // (production: per-domain metadata). The OG image comes from the school's
  // own media library when one has been set.
  useEffect(() => {
    if (bundle) {
      document.title = bundle.profile.seoTitle || `${bundle.profile.siteTitle ?? bundle.name} — ${bundle.name}`;
      const desc = bundle.profile.seoDescription || bundle.profile.tagline || "";
      const setMeta = (key: string, name: string, content: string) => {
        let el = document.head.querySelector<HTMLMetaElement>(key);
        if (!el) {
          el = document.createElement("meta");
          el.setAttribute("name", name);
          el.setAttribute("property", name.startsWith("og:") ? name : undefined as unknown as string);
          document.head.appendChild(el);
        }
        el.setAttribute("content", content);
      };
      const setProp = (prop: string, content: string) => {
        let el = document.head.querySelector<HTMLMetaElement>(`meta[property="${prop}"]`);
        if (!el) {
          el = document.createElement("meta");
          el.setAttribute("property", prop);
          document.head.appendChild(el);
        }
        el.setAttribute("content", content);
      };
      if (desc) setMeta("meta[name=description]", "description", desc);
      setProp("og:title", document.title);
      if (desc) setProp("og:description", desc);
      setProp("og:site_name", bundle.profile.siteTitle ?? bundle.name);
      setProp("og:image", bundle.profile.media?.og ? bundle.profile.media.og.url : "");
    }
    return () => { document.title = "CREXAM — PillarsConnect"; };
  }, [bundle]);

  const themeVars = useMemo(() => {
    const p = bundle?.profile;
    if (!p) return {};
    return {
      ["--sc-primary" as string]: p.primaryColor,
      ["--sc-secondary" as string]: p.secondaryColor ?? p.primaryColor,
      ["--sc-accent" as string]: p.accentColor ?? p.primaryColor,
      ["--sc-primary-soft" as string]: `color-mix(in srgb, ${p.primaryColor} 8%, white)`,
      ["--sc-primary-border" as string]: `color-mix(in srgb, ${p.primaryColor} 25%, white)`,
      ["--sc-heading-font" as string]: p.headingFont === "sans" ? "var(--font-geist-sans)" : "Georgia, 'Noto Serif', 'Times New Roman', serif",
    } as React.CSSProperties;
  }, [bundle]);

  if (loading) {
    return <div className="min-h-screen grid place-items-center text-muted-foreground text-sm">Loading school website…</div>;
  }

  if (error || !bundle) {
    const notPublished = (error ?? "").includes("not published");
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-4 text-center">
        <LogoMark mark="shield" className="w-12 h-12 text-muted-foreground/40" />
        <h1 className="text-xl font-semibold">
          {notPublished ? "This website is not published yet" : "School website not found"}
        </h1>
        <p className="text-sm text-muted-foreground max-w-md">
          {notPublished
            ? "The school has a website in preparation. Please check back later, or contact the school directly."
            : "The school website you are looking for could not be resolved. It may have been deactivated."}
        </p>
        <Button variant="outline" onClick={() => navigate("/")}>Back to CREXAM</Button>
      </div>
    );
  }

  const p = bundle.profile;
  const navSections = bundle.sections.filter((s) => s.sectionKey !== "home-extras");
  const siteTitle = p.siteTitle ?? bundle.name;
  // Uploaded logo (Media Library) with the approved procedural mark as fallback.
  const HeaderLogo = () => p.media?.logo ? (
    <img src={p.media.logo.url} alt={p.media.logo.alt ?? `${siteTitle} logo`} className="w-8 h-8 object-contain shrink-0" />
  ) : (
    <LogoMark mark={p.logoMark} color="#ffffff" className="w-8 h-8 shrink-0" />
  );

  const renderPage = () => {
    switch (page) {
      case "about": return <AboutPage bundle={bundle} />;
      case "academics": return <AcademicsPage bundle={bundle} />;
      case "admissions": return <AdmissionsPage bundle={bundle} />;
      case "student-life": return <StudentLifePage bundle={bundle} />;
      case "parents": return <ParentsPage bundle={bundle} />;
      case "news": return <NewsPage bundle={bundle} />;
      case "gallery": return <GalleryPage bundle={bundle} />;
      case "contact": return <ContactPage bundle={bundle} />;
      default: return <HomePage bundle={bundle} />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background" style={themeVars}>
      {/* Draft preview banner */}
      {bundle.preview && (
        <div className="bg-amber-500 text-amber-950 text-xs font-medium px-4 py-2 flex items-center gap-2 justify-center">
          <Eye className="w-3.5 h-3.5" aria-hidden />
          Draft preview — visible only to your school's administrators. Not public.
        </div>
      )}

      {/* ---- Tenant-branded header ---- */}
      <header style={{ background: `linear-gradient(90deg, ${p.primaryColor}, ${p.secondaryColor ?? p.primaryColor})` }} className="text-white sticky top-0 z-40 shadow-sm">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="h-16 flex items-center justify-between gap-4">
            <Link to={`/site/${bundle.slug}`} className="flex items-center gap-3 min-w-0">
              <HeaderLogo />
              <span className="truncate">
                <span className="block leading-tight font-semibold" style={{ fontFamily: "var(--sc-heading-font)" }}>{siteTitle}</span>
                {bundle.motto && <span className="hidden sm:block text-[10px] uppercase tracking-wider text-white/70">{bundle.motto}</span>}
              </span>
            </Link>

            {/* Desktop nav */}
            <nav className="hidden lg:flex items-center gap-0.5" aria-label="School website sections">
              <NavLink to={`/site/${bundle.slug}`} label="Home" active={page === "home" || page === undefined} />
              {navSections.map((s) => (
                <NavLink key={s.sectionKey} to={`/site/${bundle.slug}/${s.sectionKey}`} label={s.navLabel} active={page === s.sectionKey} />
              ))}
            </nav>

            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" className="bg-white text-neutral-900 hover:bg-white/90"
                onClick={() => navigate(`/login/${bundle.slug}`)}>
                <LogIn className="w-4 h-4 mr-1" aria-hidden /> Portal Login
              </Button>
              {/* Mobile nav */}
              <Sheet>
                <SheetTrigger asChild>
                  <Button size="icon" variant="secondary" className="lg:hidden bg-white/90 text-neutral-900" aria-label="Open menu">
                    <Menu className="w-5 h-5" aria-hidden />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-72 p-0">
                  <SheetTitle className="sr-only">Website menu</SheetTitle>
                  <div className="p-4 text-white h-full overflow-y-auto" style={{ background: `linear-gradient(160deg, ${p.primaryColor}, ${p.secondaryColor ?? p.primaryColor})` }}>
                    <div className="flex items-center gap-2 mb-4">
                      <HeaderLogo />
                      <span className="font-semibold">{siteTitle}</span>
                    </div>
                    <nav className="grid gap-1" aria-label="School website sections">
                      <Link to={`/site/${bundle.slug}`} className="px-3 py-2 rounded-md text-sm font-medium hover:bg-white/15">Home</Link>
                      {navSections.map((s) => (
                        <Link key={s.sectionKey} to={`/site/${bundle.slug}/${s.sectionKey}`} className="px-3 py-2 rounded-md text-sm font-medium hover:bg-white/15">
                          {s.navLabel}
                        </Link>
                      ))}
                    </nav>
                    <div className="mt-6 pt-4 border-t border-white/25">
                      <p className="text-xs uppercase tracking-wide text-white/70 mb-2">CREXAM portals</p>
                      <Link to={`/login/${bundle.slug}`} className="flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium hover:bg-white/15">
                        <LogIn className="w-4 h-4" aria-hidden /> Portal Login
                      </Link>
                    </div>
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
      </header>

      {/* Page body */}
      <main className="flex-1">{renderPage()}</main>

      {/* ---- Tenant-branded footer ---- */}
      <footer className="text-white" style={{ background: `linear-gradient(180deg, ${p.secondaryColor ?? p.primaryColor}, ${p.primaryColor})` }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 grid gap-10 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-3">
              <HeaderLogo />
              <div>
                <p className="font-semibold" style={{ fontFamily: "var(--sc-heading-font)" }}>{siteTitle}</p>
                {bundle.motto && <p className="text-xs text-white/70 italic">“{bundle.motto}”</p>}
              </div>
            </div>
            {bundle.schoolType && <p className="mt-3 text-sm text-white/85">{bundle.schoolType}{bundle.city ? ` · ${bundle.city}` : ""}</p>}
            {bundle.address && <p className="mt-1 text-sm text-white/75">{bundle.address}</p>}
          </div>
          <nav aria-label="Website pages">
            <p className="text-xs uppercase tracking-wide text-white/70 mb-3">Website</p>
            <ul className="grid gap-2 text-sm">
              <li><Link className="hover:underline underline-offset-4" to={`/site/${bundle.slug}`}>Home</Link></li>
              {navSections.map((s) => (
                <li key={s.sectionKey}><Link className="hover:underline underline-offset-4" to={`/site/${bundle.slug}/${s.sectionKey}`}>{s.navLabel}</Link></li>
              ))}
            </ul>
          </nav>
          <div>
            <p className="text-xs uppercase tracking-wide text-white/70 mb-3">CREXAM portals</p>
            <ul className="grid gap-1.5 text-sm">
              {PORTALS.map((portal) => (
                <li key={portal.label}>
                  <button className="flex items-center gap-2 hover:underline underline-offset-4 text-left" onClick={() => navigate(`/login/${bundle.slug}`)}>
                    <portal.icon className="w-4 h-4 opacity-80" aria-hidden />
                    <span>{portal.label}<span className="hidden sm:inline text-white/60"> — {portal.desc}</span></span>
                  </button>
                </li>
              ))}
            </ul>
            {(bundle.contactEmail || bundle.contactPhone) && (
              <p className="mt-4 text-sm text-white/85">
                {bundle.contactPhone} {bundle.contactEmail ? ` · ${bundle.contactEmail}` : ""}
              </p>
            )}
          </div>
        </div>
        <div className="border-t border-white/20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/70">
            <p>© {new Date().getFullYear()} {bundle.name}. All rights reserved.</p>
            <p className="flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" aria-hidden />
              Powered by CREXAM · PillarsConnect
              <Globe2 className="w-3.5 h-3.5 ml-1.5" aria-hidden />
              {`${bundle.slug}.creexam.app`}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
