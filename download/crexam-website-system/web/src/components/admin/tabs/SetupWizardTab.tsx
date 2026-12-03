"use client";

// Website onboarding wizard — the guided 9-step setup per the CREXAM
// specification. Saves each step via the validated admin API; the final
// step previews and publishes. Incomplete sites stay drafts.
import { useMemo, useState } from "react";
import {
  useAdminAction, clone, type AdminData,
} from "@/components/admin/shared";
import {
  SchoolIdentityEditor, BrandingEditor, AboutContentEditor, AcademicsContentEditor,
  AdmissionsContentEditor, type IdentityDraft, type BrandingDraft, type AboutDraft,
  type AcademicsDraft, type AdmissionsDraft,
} from "@/components/admin/editors";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { navigate } from "@/components/app/router";
import {
  Building2, Palette, FileText, GraduationCap, ClipboardList, ListChecks, Link2,
  Globe2, Rocket, ChevronLeft, ChevronRight, CheckCircle2, Loader2, ExternalLink,
} from "lucide-react";

const STEP_DEFS = [
  { title: "School identity", icon: Building2, hint: "Name, address and official contact information." },
  { title: "Branding", icon: Palette, hint: "Logo mark, colours and visual identity." },
  { title: "Website information", icon: FileText, hint: "Homepage text and about content." },
  { title: "Academic information", icon: GraduationCap, hint: "Levels, programmes and approach." },
  { title: "Admissions", icon: ClipboardList, hint: "Session, classes and requirements." },
  { title: "Website sections", icon: ListChecks, hint: "Which sections appear on the website." },
  { title: "Portal integration", icon: Link2, hint: "Your school's CREXAM portal destinations." },
  { title: "Domain configuration", icon: Globe2, hint: "Where the website is reachable." },
  { title: "Preview & publish", icon: Rocket, hint: "Review everything and go live." },
];

export default function SetupWizardTab({
  data, refresh, onGoTab,
}: { data: AdminData; refresh: () => void; onGoTab: (key: string) => void }) {
  const { run, busy } = useAdminAction(refresh);
  const completed = data.profile.onboardingStep;
  const [step, setStep] = useState(Math.min(Math.max(completed, 0), 8));
  const stepNumber = step + 1;

  // Drafts, resynced when server data changes (render-phase sync pattern)
  const [identity, setIdentity] = useState<IdentityDraft>(data.school);
  const [branding, setBranding] = useState<BrandingDraft>(data.profile);
  const [about, setAbout] = useState<AboutDraft>(() => findSection(data, "about"));
  const [academics, setAcademics] = useState<AcademicsDraft>(() => findSection(data, "academics"));
  const [admissions, setAdmissions] = useState<AdmissionsDraft>(() => findSection(data, "admissions"));
  const [lastData, setLastData] = useState(data);
  if (data !== lastData) {
    setLastData(data);
    setIdentity(data.school);
    setBranding(data.profile);
    setAbout(findSection(data, "about"));
    setAcademics(findSection(data, "academics"));
    setAdmissions(findSection(data, "admissions"));
  }

  const [sectionToggles, setSectionToggles] = useState(() =>
    Object.fromEntries(
      data.sections.filter((s) => s.sectionKey !== "home-extras").map((s) => [s.sectionKey, s.isEnabled])
    ) as Record<string, boolean>
  );

  const saving = busy !== null;
  const progress = useMemo(() => (Math.min(completed, 9) / 9) * 100, [completed]);

  async function saveCurrent() {
    if (step === 0) await run("updateSchoolIdentity", identity as unknown as Record<string, unknown>, "updateSchoolIdentity");
    if (step === 1) await run("updateProfile", branding as unknown as Record<string, unknown>, "updateProfile");
    if (step === 2) {
      await run("updateProfile", branding as unknown as Record<string, unknown>, "updateProfile");
      await run("updateSection", { sectionKey: "about", content: about }, "updateSection");
    }
    if (step === 3) await run("updateSection", { sectionKey: "academics", content: academics }, "updateSection");
    if (step === 4) await run("updateSection", { sectionKey: "admissions", content: admissions }, "updateSection");
    if (step === 5) {
      for (const [key, enabled] of Object.entries(sectionToggles)) {
        await run("updateSection", { sectionKey: key, isEnabled: enabled }, "updateSection");
      }
    }
    await run("setOnboardingStep", { step: stepNumber }, "setOnboardingStep");
  }

  const stepIncomplete: string[] = (() => {
    switch (step) {
      case 0: {
        const missing: string[] = [];
        if (!identity.name?.trim()) missing.push("School name");
        if (!identity.contactEmail?.trim() && !identity.contactPhone?.trim()) missing.push("Contact email or phone");
        if (!identity.address?.trim()) missing.push("Campus address");
        return missing;
      }
      case 1: {
        const missing: string[] = [];
        if (!branding.siteTitle?.trim()) missing.push("Website title");
        if (!branding.primaryColor?.trim()) missing.push("Primary colour");
        return missing;
      }
      case 2: {
        const missing: string[] = [];
        if (!branding.heroHeading?.trim()) missing.push("Hero heading");
        if (!about.mission?.trim()) missing.push("Mission");
        return missing;
      }
      case 4: {
        const missing: string[] = [];
        if (!admissions.session?.trim()) missing.push("Admission session");
        if (!admissions.classesAvailable?.length) missing.push("At least one admitting class");
        return missing;
      }
      default: return [];
    }
  })();

  const activeDomain = data.domains.find((d) => d.isActive);

  return (
    <div className="grid lg:grid-cols-[260px_1fr] gap-6">
      {/* Step rail */}
      <nav aria-label="Wizard steps" className="grid gap-1.5 content-start">
        <div className="mb-2">
          <Progress value={progress} className="h-2 mb-1.5" />
          <p className="text-xs text-muted-foreground">{Math.min(completed, 9)} of 9 steps completed</p>
        </div>
        {STEP_DEFS.map((s, i) => {
          const done = i < completed;
          const current = i === step;
          return (
            <button
              key={s.title}
              onClick={() => setStep(i)}
              aria-current={current ? "step" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors border ${
                current ? "border-primary bg-primary/5 font-medium" : "border-transparent hover:bg-muted/50"
              }`}
            >
              <span className={`grid place-items-center w-7 h-7 rounded-full shrink-0 text-xs font-semibold ${
                done ? "bg-emerald-600 text-white" : current ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              }`}>
                {done ? <CheckCircle2 className="w-4 h-4" aria-hidden /> : i + 1}
              </span>
              <span className="min-w-0 truncate">{s.title}</span>
            </button>
          );
        })}
      </nav>

      {/* Step body */}
      <div>
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              {(() => { const I = STEP_DEFS[step].icon; return <I className="w-5 h-5 text-primary" aria-hidden />; })()}
              Step {stepNumber}: {STEP_DEFS[step].title}
            </CardTitle>
            <p className="text-sm text-muted-foreground">{STEP_DEFS[step].hint}</p>
          </CardHeader>
          <CardContent className="grid gap-6">
            {step === 0 && <SchoolIdentityEditor value={identity} onChange={setIdentity} />}
            {step === 1 && <BrandingEditor value={branding} onChange={setBranding} />}
            {step === 2 && (
              <div className="grid gap-6">
                <div className="grid gap-4">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground font-medium">Homepage</p>
                  <BrandingEditor value={branding} onChange={setBranding} />
                </div>
                <div className="grid gap-4 border-t pt-6">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground font-medium">About the school</p>
                  <AboutContentEditor value={about} onChange={setAbout} />
                </div>
              </div>
            )}
            {step === 3 && <AcademicsContentEditor value={academics} onChange={setAcademics} />}
            {step === 4 && <AdmissionsContentEditor value={admissions} onChange={setAdmissions} />}
            {step === 5 && (
              <div className="grid gap-3">
                {data.sections.filter((s) => s.sectionKey !== "home-extras").map((s) => (
                  <div key={s.sectionKey} className="flex items-center justify-between rounded-lg border p-3.5">
                    <div>
                      <p className="text-sm font-medium">{s.navLabel}</p>
                      <p className="text-xs text-muted-foreground">
                        {s.isMandatory ? "Mandatory — always shown" : s.isEnabled ? "Shown on the website" : "Hidden from the website"}
                      </p>
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="accent-primary w-4 h-4"
                        checked={sectionToggles[s.sectionKey] ?? s.isEnabled}
                        disabled={s.isMandatory}
                        onChange={(e) => setSectionToggles({ ...sectionToggles, [s.sectionKey]: e.target.checked })}
                        aria-label={`Show ${s.navLabel} section`}
                      />
                      Visible
                    </label>
                  </div>
                ))}
                <p className="text-xs text-muted-foreground">
                  Section content is edited in the “Pages &amp; Sections” tab after the wizard.
                </p>
              </div>
            )}
            {step === 6 && (
              <div className="grid gap-4">
                <p className="text-sm text-muted-foreground">
                  These destinations are wired to the real CREXAM portals for {data.school.name}.
                  Visitors of your website reach them from the header and footer — no separate logins.
                </p>
                <div className="grid sm:grid-cols-2 gap-3">
                  {[
                    { label: "Student Portal", route: "#/login/" + data.school.slug, desc: "Results, examinations and announcements" },
                    { label: "Parent Portal", route: "#/login/" + data.school.slug, desc: "Linked children's records and results" },
                    { label: "Teacher / Staff Portal", route: "#/login/" + data.school.slug, desc: "Classes and student registers" },
                    { label: "Administrator Portal", route: "#/login/" + data.school.slug, desc: "School administration and this website" },
                  ].map((p) => (
                    <Card key={p.label}><CardContent className="p-4">
                      <p className="text-sm font-medium">{p.label}</p>
                      <p className="text-xs text-muted-foreground mt-1">{p.desc}</p>
                      <code className="text-[11px] text-muted-foreground mt-2 block break-all">{p.route}</code>
                    </CardContent></Card>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  Portals are always the genuine CREXAM routes — a student of another school cannot enter through
                  your website, and this requires no configuration.
                </p>
              </div>
            )}
            {step === 7 && (
              <div className="grid gap-4">
                <div className="rounded-lg border p-4">
                  <p className="text-sm font-medium">Current website address</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    <code>creexam.app/site/{data.school.slug}</code> — the safe school-slug fallback always available.
                  </p>
                </div>
                <div className="rounded-lg border p-4">
                  <p className="text-sm font-medium">Custom domain</p>
                  {activeDomain ? (
                    <p className="text-sm text-muted-foreground mt-1">
                      <code>{activeDomain.domain}</code> — verified &amp; active.
                    </p>
                  ) : (
                    <p className="text-sm text-muted-foreground mt-1">
                      No active custom domain. Add and verify one from the Domain tab whenever you are ready;
                      activation follows the platform verification process.
                    </p>
                  )}
                  <Button variant="outline" size="sm" className="mt-3" onClick={() => onGoTab("domain")}>
                    <Globe2 className="w-4 h-4 mr-1.5" aria-hidden /> Manage domains
                  </Button>
                </div>
              </div>
            )}
            {step === 8 && (
              <div className="grid gap-5">
                {data.readiness.missing.length > 0 ? (
                  <Alert>
                    <Rocket className="w-4 h-4" aria-hidden />
                    <AlertTitle>Almost there</AlertTitle>
                    <AlertDescription>
                      <ul className="list-disc pl-4 mt-1 grid gap-0.5 text-sm">
                        {data.readiness.missing.map((m) => <li key={m}>{m}</li>)}
                      </ul>
                    </AlertDescription>
                  </Alert>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Everything mandatory is in place. Preview the website exactly as the public will see it,
                    then publish when you are satisfied.
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => navigate(`/preview/${data.school.slug}`)}>
                    <ExternalLink className="w-4 h-4 mr-1.5" aria-hidden /> Preview website
                  </Button>
                  <Button onClick={() => run("publish", {}, "publish")} disabled={saving}>
                    {busy === "publish" ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden /> : <Rocket className="w-4 h-4 mr-1.5" aria-hidden />}
                    Publish website
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Status right now: <Badge variant="secondary">{data.profile.publicationStatus}</Badge>
                </p>
              </div>
            )}

            {stepIncomplete.length > 0 && step < 8 && (
              <p className="text-xs text-amber-700">
                This step is incomplete: {stepIncomplete.join(", ")}. You can still save and continue.
              </p>
            )}

            {/* Controls */}
            <div className="flex items-center justify-between border-t pt-4">
              <Button variant="outline" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0 || saving}>
                <ChevronLeft className="w-4 h-4 mr-1.5" aria-hidden /> Back
              </Button>
              <Button onClick={saveCurrent} disabled={saving}>
                {saving && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden />}
                Save {step < 8 ? "and continue" : ""}
                {step < 8 && <ChevronRight className="w-4 h-4 ml-1.5" aria-hidden />}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function findSection<T>(data: AdminData, key: string): T {
  const s = data.sections.find((x) => x.sectionKey === key);
  return (clone(s?.content ?? {}) as T);
}
