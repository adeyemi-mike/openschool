"use client";

// Public multi-step admissions application. Validated client and server side;
// on success the school's admissions inbox receives the enquiry — a
// submission never creates an authorised student account.
import { useMemo, useState } from "react";
import { useApi, apiPost } from "@/lib/client";
import type { SiteBundle, AdmissionsContent } from "@/lib/schemas";
import { contentOf } from "@/components/site/sections/HomePage";
import { navigate } from "@/components/app/router";
import { heroStyle, LogoMark } from "@/components/site/procedural";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2, ChevronLeft, ChevronRight, GraduationCap, Users, School2,
  ClipboardList, FileCheck, AlertCircle, PartyPopper,
} from "lucide-react";

type Form = {
  firstName: string; lastName: string; dob: string; gender: string;
  guardianName: string; guardianEmail: string; guardianPhone: string; relationship: string;
  classApplied: string; previousSchool: string; address: string; notes: string;
};

const STEPS = [
  { title: "Student information", icon: GraduationCap },
  { title: "Parent / guardian", icon: Users },
  { title: "Class applying for", icon: School2 },
  { title: "Additional details", icon: ClipboardList },
  { title: "Review & submit", icon: FileCheck },
];

export default function AdmissionsApply({ slug }: { slug: string }) {
  const { data: bundle, error, loading } = useApi<SiteBundle>(`/api/public/site?slug=${encodeURIComponent(slug)}`);
  const admissions = contentOf<AdmissionsContent>(bundle ?? ({} as SiteBundle), "admissions");
  const classes = admissions?.classesAvailable ?? [];
  const [step, setStep] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<Form>({
    firstName: "", lastName: "", dob: "", gender: "unspecified",
    guardianName: "", guardianEmail: "", guardianPhone: "", relationship: "Parent",
    classApplied: "", previousSchool: "", address: "", notes: "",
  });

  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (step === 0) {
      if (!form.firstName.trim()) e.firstName = "First name is required";
      if (!form.lastName.trim()) e.lastName = "Last name is required";
    }
    if (step === 1) {
      if (!form.guardianName.trim()) e.guardianName = "Guardian name is required";
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.guardianEmail)) e.guardianEmail = "A valid email address is required";
    }
    if (step === 2 && !form.classApplied) e.classApplied = "Select the class you are applying for";
    return e;
  }, [form, step]);

  const canNext = Object.keys(errors).length === 0;

  async function submit() {
    setBusy(true);
    setSubmitError(null);
    try {
      const res = await apiPost<{ referenceCode: string; message: string }>("/api/public/admissions", {
        slug,
        student: { firstName: form.firstName, lastName: form.lastName, dob: form.dob, gender: form.gender },
        guardian: { name: form.guardianName, email: form.guardianEmail, phone: form.guardianPhone, relationship: form.relationship },
        classApplied: form.classApplied,
        previousSchool: form.previousSchool,
        address: form.address,
        notes: form.notes,
      });
      setReference(res.referenceCode);
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : "Submission failed");
    } finally {
      setBusy(false);
    }
  }

  const p = bundle?.profile;

  if (loading) return <div className="min-h-screen grid place-items-center text-sm text-muted-foreground">Loading application…</div>;
  if (error || !bundle) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-xl font-semibold">Online applications unavailable</h1>
        <p className="text-sm text-muted-foreground max-w-md">This school is not accepting online applications at the moment. Please contact the school directly.</p>
        <Button variant="outline" onClick={() => navigate(`/site/${slug}`)}>Back to the school website</Button>
      </div>
    );
  }

  // ---- Success screen ----
  if (reference) {
    return (
      <div className="min-h-screen flex flex-col" style={{ ["--sc-primary" as string]: p!.primaryColor, ["--sc-secondary" as string]: p!.secondaryColor ?? p!.primaryColor } as React.CSSProperties}>
        <header className="h-16 grid place-items-center text-white" style={{ background: p!.primaryColor }}>
          <div className="flex items-center gap-3">
            <LogoMark mark={p!.logoMark} color="#ffffff" className="w-8 h-8" />
            <span className="font-semibold">{p!.siteTitle ?? bundle.name}</span>
          </div>
        </header>
        <main className="flex-1 grid place-items-center px-4 py-16">
          <Card className="max-w-lg w-full">
            <CardContent className="p-8 text-center">
              <span className="mx-auto mb-4 grid place-items-center w-14 h-14 rounded-full" style={{ background: `color-mix(in srgb, ${p!.primaryColor} 12%, white)`, color: p!.primaryColor }}>
                <PartyPopper className="w-7 h-7" aria-hidden />
              </span>
              <h1 className="text-2xl font-bold">Application received</h1>
              <p className="text-sm text-muted-foreground mt-2">
                Thank you — {bundle.name} has received the application for {form.firstName} {form.lastName}.
              </p>
              <div className="mt-5 p-4 rounded-lg border bg-muted/40">
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Your application reference</p>
                <p className="text-xl font-bold tracking-wider mt-1" style={{ color: p!.primaryColor }}>{reference}</p>
              </div>
              <p className="text-xs text-muted-foreground mt-4 leading-relaxed">
                Keep this reference for any follow-up with the school. The admissions office will reach out
                about the next steps{admissions?.contactEmail ? ` at ${admissions.contactEmail}` : ""}.
              </p>
              <Button className="mt-6 w-full sm:w-auto" onClick={() => navigate(`/site/${slug}`)} style={{ background: p!.primaryColor }}>
                Back to the school website
              </Button>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  // ---- Wizard ----
  const stepValid = canNext;
  return (
    <div className="min-h-screen flex flex-col bg-muted/30">
      {/* Branded application header */}
      <header className="text-white" style={heroStyle(p!.primaryColor, p!.secondaryColor, "gradient-3")}>
        <div className="mx-auto max-w-3xl px-4 sm:px-6 py-8">
          <div className="flex items-center gap-3">
            <LogoMark mark={p!.logoMark} color="#ffffff" className="w-8 h-8" />
            <div>
              <p className="font-semibold">{p!.siteTitle ?? bundle.name}</p>
              <p className="text-xs text-white/75">Admission application · {admissions?.session ?? new Date().getFullYear()} session</p>
            </div>
          </div>
          <h1 className="mt-4 text-xl sm:text-2xl font-bold">Admission Application</h1>
          <p className="mt-1 text-sm text-white/85">Complete each step. You will receive an application reference when you submit.</p>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-8">
        {/* Progress */}
        <ol className="flex items-center gap-1 mb-6" aria-label="Application progress">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex-1">
              <div className={`h-1.5 rounded-full ${i <= step ? "" : "bg-muted"}`} style={i <= step ? { background: p!.primaryColor } : undefined} />
            </li>
          ))}
        </ol>
        <p className="text-sm text-muted-foreground mb-4 text-center">
          Step {step + 1} of {STEPS.length}: <strong className="text-foreground">{STEPS[step].title}</strong>
        </p>

        <Card>
          <CardContent className="p-6 sm:p-8">
            {step === 0 && (
              <fieldset className="grid gap-4">
                <legend className="font-semibold mb-1 flex items-center gap-2"><GraduationCap className="w-4 h-4" style={{ color: p!.primaryColor }} aria-hidden /> Student information</legend>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="st-first">First name *</Label>
                    <Input id="st-first" value={form.firstName} onChange={(e) => set({ firstName: e.target.value })} aria-invalid={!!errors.firstName} />
                    {errors.firstName && <p className="text-xs text-destructive">{errors.firstName}</p>}
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="st-last">Last name *</Label>
                    <Input id="st-last" value={form.lastName} onChange={(e) => set({ lastName: e.target.value })} aria-invalid={!!errors.lastName} />
                    {errors.lastName && <p className="text-xs text-destructive">{errors.lastName}</p>}
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="st-dob">Date of birth</Label>
                    <Input id="st-dob" type="date" value={form.dob} onChange={(e) => set({ dob: e.target.value })} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Gender</Label>
                    <RadioGroup value={form.gender} onValueChange={(v) => set({ gender: v })} className="flex gap-4 pt-1.5">
                      <div className="flex items-center gap-1.5"><RadioGroupItem value="male" id="g-m" /><Label htmlFor="g-m" className="font-normal text-sm">Male</Label></div>
                      <div className="flex items-center gap-1.5"><RadioGroupItem value="female" id="g-f" /><Label htmlFor="g-f" className="font-normal text-sm">Female</Label></div>
                    </RadioGroup>
                  </div>
                </div>
              </fieldset>
            )}

            {step === 1 && (
              <fieldset className="grid gap-4">
                <legend className="font-semibold mb-1 flex items-center gap-2"><Users className="w-4 h-4" style={{ color: p!.primaryColor }} aria-hidden /> Parent / guardian information</legend>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="g-name">Full name *</Label>
                    <Input id="g-name" value={form.guardianName} onChange={(e) => set({ guardianName: e.target.value })} />
                    {errors.guardianName && <p className="text-xs text-destructive">{errors.guardianName}</p>}
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="g-rel">Relationship to student</Label>
                    <Select value={form.relationship} onValueChange={(v) => set({ relationship: v })}>
                      <SelectTrigger id="g-rel"><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="Parent">Parent</SelectItem><SelectItem value="Guardian">Guardian</SelectItem><SelectItem value="Sponsor">Sponsor</SelectItem></SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="g-email">Email address *</Label>
                    <Input id="g-email" type="email" value={form.guardianEmail} onChange={(e) => set({ guardianEmail: e.target.value })} />
                    {errors.guardianEmail && <p className="text-xs text-destructive">{errors.guardianEmail}</p>}
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="g-phone">Phone number</Label>
                    <Input id="g-phone" value={form.guardianPhone} onChange={(e) => set({ guardianPhone: e.target.value })} placeholder="+234 ..." />
                  </div>
                </div>
              </fieldset>
            )}

            {step === 2 && (
              <fieldset className="grid gap-4">
                <legend className="font-semibold mb-1 flex items-center gap-2"><School2 className="w-4 h-4" style={{ color: p!.primaryColor }} aria-hidden /> Class applying for</legend>
                {classes.length > 0 ? (
                  <div className="grid gap-1.5">
                    <Label htmlFor="g-class">Class / level *</Label>
                    <Select value={form.classApplied} onValueChange={(v) => set({ classApplied: v })}>
                      <SelectTrigger id="g-class"><SelectValue placeholder="Select a class" /></SelectTrigger>
                      <SelectContent>
                        {classes.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    {errors.classApplied && <p className="text-xs text-destructive">{errors.classApplied}</p>}
                  </div>
                ) : (
                  <div className="grid gap-1.5">
                    <Label htmlFor="g-class-free">Class / level *</Label>
                    <Input id="g-class-free" value={form.classApplied} onChange={(e) => set({ classApplied: e.target.value })} placeholder="e.g. Primary 3" />
                    {errors.classApplied && <p className="text-xs text-destructive">{errors.classApplied}</p>}
                  </div>
                )}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="g-prev">Previous school (if any)</Label>
                    <Input id="g-prev" value={form.previousSchool} onChange={(e) => set({ previousSchool: e.target.value })} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="g-addr">Home address</Label>
                    <Input id="g-addr" value={form.address} onChange={(e) => set({ address: e.target.value })} />
                  </div>
                </div>
                {admissions?.requiredDocuments && admissions.requiredDocuments.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    <strong className="font-medium">Documents required later:</strong> {admissions.requiredDocuments.join(" · ")}
                  </p>
                )}
              </fieldset>
            )}

            {step === 3 && (
              <fieldset className="grid gap-4">
                <legend className="font-semibold mb-1 flex items-center gap-2"><ClipboardList className="w-4 h-4" style={{ color: p!.primaryColor }} aria-hidden /> Additional details</legend>
                <div className="grid gap-1.5">
                  <Label htmlFor="g-notes">Anything else the school should know?</Label>
                  <Textarea id="g-notes" rows={5} value={form.notes} onChange={(e) => set({ notes: e.target.value })}
                    placeholder="Learning support needs, languages spoken at home, interests…" />
                </div>
              </fieldset>
            )}

            {step === 4 && (
              <div className="grid gap-5">
                <h2 className="font-semibold flex items-center gap-2"><FileCheck className="w-4 h-4" style={{ color: p!.primaryColor }} aria-hidden /> Review your application</h2>
                <dl className="grid sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
                  {[
                    ["Student", `${form.firstName} ${form.lastName}`],
                    ["Date of birth", form.dob || "—"],
                    ["Gender", form.gender !== "unspecified" ? form.gender : "—"],
                    ["Guardian", `${form.guardianName} (${form.relationship.toLowerCase()})`],
                    ["Guardian email", form.guardianEmail],
                    ["Guardian phone", form.guardianPhone || "—"],
                    ["Class applied for", form.classApplied],
                    ["Previous school", form.previousSchool || "—"],
                    ["Home address", form.address || "—"],
                  ].map(([k, v]) => (
                    <div key={k} className="flex gap-2">
                      <dt className="text-muted-foreground w-36 shrink-0">{k}</dt>
                      <dd className="font-medium">{v}</dd>
                    </div>
                  ))}
                </dl>
                {form.notes && (
                  <p className="text-sm text-muted-foreground border rounded-md p-3"><strong className="text-foreground font-medium">Notes:</strong> {form.notes}</p>
                )}
                <Alert>
                  <AlertCircle className="w-4 h-4" aria-hidden />
                  <AlertTitle>Before you submit</AlertTitle>
                  <AlertDescription>
                    Submitting this form records an admissions enquiry only — it does not create a student account
                    and does not constitute an offer of admission or a payment.
                  </AlertDescription>
                </Alert>
                {submitError && (
                  <Alert variant="destructive">
                    <AlertCircle className="w-4 h-4" aria-hidden />
                    <AlertTitle>Submission failed</AlertTitle>
                    <AlertDescription>{submitError}</AlertDescription>
                  </Alert>
                )}
              </div>
            )}

            {/* Controls */}
            <div className="mt-8 flex items-center justify-between gap-3">
              <Button variant="outline" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0 || busy}>
                <ChevronLeft className="w-4 h-4 mr-1.5" aria-hidden /> Back
              </Button>
              {step < STEPS.length - 1 ? (
                <Button onClick={() => setStep((s) => s + 1)} disabled={!stepValid}>
                  Continue <ChevronRight className="w-4 h-4 ml-1.5" aria-hidden />
                </Button>
              ) : (
                <Button onClick={submit} disabled={busy || Object.keys(errors).length > 0} style={{ background: p!.primaryColor }}>
                  {busy ? "Submitting…" : "Submit application"} <CheckCircle2 className="w-4 h-4 ml-1.5" aria-hidden />
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <p className="text-xs text-muted-foreground text-center mt-6">
          <Badge variant="secondary" className="mr-1.5">Verification</Badge>
          Submissions are validated and rate-limited. {bundle.name} reviews every application before admission.
        </p>
      </main>
    </div>
  );
}
