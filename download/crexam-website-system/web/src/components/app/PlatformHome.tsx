"use client";

// CREXAM platform home: the public face of the multi-tenant system.
// Shows published tenant websites rendered from the same shared engine.
import { useState } from "react";
import { useApi } from "@/lib/client";
import { Link, navigate } from "@/components/app/router";
import { useSession } from "@/components/app/session";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LogoMark } from "@/components/site/procedural";
import {
  School2, LogIn, Globe2, LayoutTemplate, ShieldCheck, ArrowRight, ChevronDown, Info,
} from "lucide-react";

type DirectorySchool = {
  slug: string;
  name: string;
  abbreviation: string | null;
  tagline: string | null;
  schoolType: string;
  city: string | null;
  country: string | null;
  primaryColor: string;
  secondaryColor: string;
  logoMark: string;
  customDomain: string | null;
};

export default function PlatformHome() {
  const { data } = useApi<{ schools: DirectorySchool[] }>("/api/public/directory");
  const { user } = useSession();
  const [showDemo, setShowDemo] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Platform header */}
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 font-semibold text-lg min-w-0">
            <span className="grid place-items-center w-9 h-9 rounded-lg bg-primary text-primary-foreground shrink-0">
              <School2 className="w-5 h-5" aria-hidden />
            </span>
            <span className="truncate">CREXAM<span className="text-muted-foreground font-normal hidden sm:inline"> · PillarsConnect</span></span>
          </Link>
          <nav className="flex items-center gap-2">
            {user ? (
              <>
                <Button variant="ghost" size="sm" onClick={() => navigate("/portal/website")}>
                  <LayoutTemplate className="w-4 h-4 mr-1.5" aria-hidden /> Website Manager
                </Button>
                <Button size="sm" onClick={() => navigate("/portal/student")}>My Portal</Button>
              </>
            ) : (
              <Button size="sm" onClick={() => navigate("/login")}>
                <LogIn className="w-4 h-4 mr-1.5" aria-hidden /> Portal Login
              </Button>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b bg-gradient-to-b from-emerald-50/60 to-background dark:from-emerald-950/20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20 text-center">
            <Badge variant="outline" className="mb-4 gap-1.5">
              <ShieldCheck className="w-3 h-3" aria-hidden /> One platform · Every school website
            </Badge>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight max-w-3xl mx-auto">
              Every CREXAM school gets its own branded public website
            </h1>
            <p className="mt-4 text-muted-foreground text-base sm:text-lg max-w-2xl mx-auto">
              One shared website engine, one database, one login — and each school keeps its own identity,
              colours, content, domain and portal access. These are live tenant websites of the same application:
            </p>
          </div>
        </section>

        {/* Tenant website directory */}
        <section aria-labelledby="dir-heading" className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-14 w-full">
          <h2 id="dir-heading" className="text-xl font-semibold mb-1">Published school websites</h2>
          <p className="text-sm text-muted-foreground mb-6">Each website below is fully branded and independently configured — rendered by the same reusable template engine.</p>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data?.schools.map((s) => (
              <Card key={s.slug} className="group overflow-hidden hover:shadow-md transition-shadow">
                <div
                  className="h-24 relative"
                  style={{ background: `linear-gradient(135deg, ${s.primaryColor}, ${s.secondaryColor ?? s.primaryColor})` }}
                >
                  <div className="absolute right-3 bottom-3">
                    <LogoMark mark={s.logoMark} color="#ffffff" className="w-10 h-10 opacity-90" />
                  </div>
                </div>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-lg leading-tight">{s.name}</h3>
                    <Badge variant="secondary" className="shrink-0 text-[11px]">{s.schoolType}</Badge>
                  </div>
                  {s.tagline && <p className="text-sm text-muted-foreground mt-1.5 line-clamp-2">{s.tagline}</p>}
                  <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1.5">
                    <Globe2 className="w-3.5 h-3.5 shrink-0" aria-hidden />
                    {s.customDomain ?? `creexam.app/site/${s.slug}`}
                    {s.city ? ` · ${s.city}` : ""}
                  </p>
                  <div className="mt-4 flex gap-2">
                    <Button size="sm" className="flex-1" onClick={() => navigate(`/site/${s.slug}`)}>
                      Visit website <ArrowRight className="w-3.5 h-3.5 ml-1.5" aria-hidden />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => navigate(`/site/${s.slug}/admissions`)}>
                      Admissions
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
            {!data && (
              <p className="text-sm text-muted-foreground">Loading published websites…</p>
            )}
          </div>
          {data && data.schools.length === 0 && (
            <p className="text-sm text-muted-foreground">No school websites are published yet.</p>
          )}
        </section>

        {/* How the engine works */}
        <section aria-labelledby="arch-heading" className="border-t bg-muted/40">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
            <h2 id="arch-heading" className="text-xl font-semibold mb-6">How the reusable system works</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { icon: LayoutTemplate, title: "Shared template engine", body: "One component set renders every tenant site. Only the resolved configuration differs." },
                { icon: Globe2, title: "Tenant resolution", body: "Verified custom domains, subdomains, or a safe slug fallback — resolved server-side only." },
                { icon: ShieldCheck, title: "Tenant isolation", body: "Every record is school-scoped. Sessions resolve the school; URLs never grant access." },
                { icon: School2, title: "Portal integration", body: "Student, parent, teacher and admin portals share one authentication and role system." },
              ].map((f) => (
                <Card key={f.title}>
                  <CardContent className="p-5">
                    <f.icon className="w-5 h-5 text-primary mb-3" aria-hidden />
                    <h3 className="font-medium text-sm">{f.title}</h3>
                    <p className="text-sm text-muted-foreground mt-1.5">{f.body}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t mt-auto">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-sm text-muted-foreground">
          <p>CREXAM — a PillarsConnect platform · Reference implementation</p>
          <button
            onClick={() => setShowDemo((v) => !v)}
            className="flex items-center gap-1.5 underline underline-offset-4 hover:text-foreground"
          >
            <Info className="w-4 h-4" aria-hidden /> Demo accounts <ChevronDown className={`w-4 h-4 transition-transform ${showDemo ? "rotate-180" : ""}`} aria-hidden />
          </button>
        </div>
        {showDemo && (
          <div className="mx-auto max-w-6xl px-4 sm:px-6 pb-6">
            <Card>
              <CardContent className="p-4 text-sm">
                <p className="mb-2 font-medium">Demo accounts (password <code className="px-1 rounded bg-muted">Demo@1234</code>):</p>
                <ul className="grid gap-1.5 sm:grid-cols-2 text-muted-foreground">
                  <li>super@creexam.app — platform super admin</li>
                  <li>principal@crestfield.edu — Crestfield school admin</li>
                  <li>provost@harborlight.edu — Harborlight school admin</li>
                  <li>head@willowmere.edu — Willowmere admin (draft site wizard)</li>
                  <li>teacher@crestfield.edu — teacher</li>
                  <li>parent@crestfield.edu — parent (2 children)</li>
                  <li>student@crestfield.edu — student</li>
                  <li>parent@harborlight.edu — parent at another school</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        )}
      </footer>
    </div>
  );
}
