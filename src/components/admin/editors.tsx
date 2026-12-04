"use client";

// Typed content editors — one editor per section schema, shared by the
// setup wizard and the Pages & Sections / Admissions management tabs.
import {
  TextField, AreaField, ColorField, StringListField, ObjectListField, SwitchField,
} from "@/components/admin/shared";
import { LogoMark, tileStyle } from "@/components/site/procedural";
import { MediaSlotField } from "@/components/admin/MediaPicker";
import type { AdminProfile, AdminSchool } from "@/components/admin/shared";
import type { MediaCategory } from "@/lib/media";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

// ------------------------------------------------------- School identity ----
export type IdentityDraft = AdminSchool;

export function SchoolIdentityEditor({ value, onChange }: { value: IdentityDraft; onChange: (v: IdentityDraft) => void }) {
  const set = (patch: Partial<IdentityDraft>) => onChange({ ...value, ...patch });
  return (
    <div className="grid gap-4">
      <div className="grid sm:grid-cols-2 gap-4">
        <TextField label="School name *" value={value.name ?? ""} onChange={(v) => set({ name: v })} placeholder="Official school name" />
        <TextField label="Abbreviation" value={value.abbreviation ?? ""} onChange={(v) => set({ abbreviation: v })} placeholder="e.g. CA" />
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <TextField label="Motto" value={value.motto ?? ""} onChange={(v) => set({ motto: v })} />
        <TextField label="Tagline" value={value.tagline ?? ""} onChange={(v) => set({ tagline: v })} />
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="grid gap-1.5">
          <Label className="text-xs">School type</Label>
          <Select value={value.schoolType ?? "Primary"} onValueChange={(v) => set({ schoolType: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {["Nursery", "Primary", "Secondary", "Nursery, Primary & Secondary", "Mixed", "Other"].map((t) => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <TextField label="City" value={value.city ?? ""} onChange={(v) => set({ city: v })} />
      </div>
      <AreaField label="Campus address" rows={2} value={value.address ?? ""} onChange={(v) => set({ address: v })} />
      <div className="grid sm:grid-cols-3 gap-4">
        <TextField label="Country" value={value.country ?? ""} onChange={(v) => set({ country: v })} />
        <TextField label="School email" type="email" value={value.contactEmail ?? ""} onChange={(v) => set({ contactEmail: v })} />
        <TextField label="Telephone" value={value.contactPhone ?? ""} onChange={(v) => set({ contactPhone: v })} />
      </div>
      <TextField label="Official WhatsApp number" value={value.whatsapp ?? ""} onChange={(v) => set({ whatsapp: v })} />
    </div>
  );
}

// ----------------------------------------------------------------- Branding ----
export type BrandingDraft = Pick<
  AdminProfile, "siteTitle" | "tagline" | "heroHeading" | "heroDescription" |
  "heroPrimaryCta" | "heroSecondaryCta" | "headingFont" | "primaryColor" |
  "secondaryColor" | "accentColor" | "logoMark" | "heroImage" |
  "logoMediaId" | "heroMediaId" | "heroMobileMediaId" | "ogMediaId"
> & { headingFont: string };

export function BrandingEditor({ value, onChange }: { value: BrandingDraft; onChange: (v: BrandingDraft) => void }) {
  const set = (patch: Partial<BrandingDraft>) => onChange({ ...value, ...patch });
  return (
    <div className="grid gap-6">
      <div className="grid sm:grid-cols-2 gap-4">
        <TextField label="Website title *" value={value.siteTitle ?? ""} onChange={(v) => set({ siteTitle: v })} placeholder="Shown in the header and browser tab" />
        <TextField label="Website tagline" value={value.tagline ?? ""} onChange={(v) => set({ tagline: v })} />
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <TextField label="Hero heading *" value={value.heroHeading ?? ""} onChange={(v) => set({ heroHeading: v })} placeholder="The first line visitors read" />
        <TextField label="Primary call-to-action label" value={value.heroPrimaryCta ?? ""} onChange={(v) => set({ heroPrimaryCta: v })} placeholder="e.g. Apply for Admission" />
      </div>
      <AreaField label="Hero description" value={value.heroDescription ?? ""} onChange={(v) => set({ heroDescription: v })} rows={3} />
      <div className="grid sm:grid-cols-2 gap-4">
        <TextField label="Secondary call-to-action label" value={value.heroSecondaryCta ?? ""} onChange={(v) => set({ heroSecondaryCta: v })} />
        <div className="grid gap-1.5">
          <Label className="text-xs">Heading typography (approved choices)</Label>
          <Select value={value.headingFont || "serif"} onValueChange={(v) => set({ headingFont: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="serif">Classic serif — traditional school feel</SelectItem>
              <SelectItem value="sans">Modern sans — contemporary feel</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <ColorField label="Primary brand colour *" value={value.primaryColor ?? "#2f7d5a"} onChange={(v) => set({ primaryColor: v })} />
        <ColorField label="Secondary colour" value={value.secondaryColor ?? ""} onChange={(v) => set({ secondaryColor: v })} />
        <ColorField label="Accent colour" value={value.accentColor ?? ""} onChange={(v) => set({ accentColor: v })} />
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="grid gap-1.5">
          <Label className="text-xs">Logo mark (approved marks)</Label>
          <div className="flex gap-2">
            {(["shield", "book", "star", "arch"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => set({ logoMark: m })}
                aria-label={`Choose ${m} logo mark`}
                aria-pressed={value.logoMark === m}
                className={`grid place-items-center w-14 h-14 rounded-lg border-2 transition-colors ${value.logoMark === m ? "border-primary" : "border-muted hover:border-muted-foreground/40"}`}
                style={{ color: value.primaryColor || "#2f7d5a" }}
              >
                <LogoMark mark={m} className="w-8 h-8" />
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-1.5">
          <Label className="text-xs">Hero background style (used when no image is set)</Label>
          <div className="flex gap-2">
            {(["gradient-1", "gradient-2", "gradient-3"] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => set({ heroImage: g })}
                aria-label={`Choose hero style ${g}`}
                aria-pressed={value.heroImage === g}
                className={`w-24 h-14 rounded-lg border-2 transition-colors ${value.heroImage === g ? "border-primary" : "border-muted hover:border-muted-foreground/40"}`}
                style={tileStyle(value.primaryColor || "#2f7d5a", value.secondaryColor || "#1a5a40")}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Uploaded images from the school's own media library */}
      <div className="border rounded-lg p-4 grid gap-4">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-xs font-medium">School images (from the Media Library)</Label>
          <Badge variant="outline" className="text-[10px]">tenant-scoped uploads</Badge>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <MediaSlotField label="Logo & favicon" hint="Shown in the website header; falls back to the approved logo mark." mediaId={value.logoMediaId} onChange={(id) => set({ logoMediaId: id })} defaultCategory={"logo-favicon" as MediaCategory} aspect="aspect-square" />
          <MediaSlotField label="Hero image — desktop" hint="Homepage banner on large screens (1200×600 or larger)." mediaId={value.heroMediaId} onChange={(id) => set({ heroMediaId: id })} defaultCategory={"hero-desktop" as MediaCategory} />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <MediaSlotField label="Hero image — mobile" hint="Homepage banner on phones (800×600 or larger)." mediaId={value.heroMobileMediaId} onChange={(id) => set({ heroMobileMediaId: id })} defaultCategory={"hero-mobile" as MediaCategory} />
          <MediaSlotField label="Social sharing / Open Graph" hint="Shown when the site is shared on WhatsApp, Facebook or X (1200×630)." mediaId={value.ogMediaId} onChange={(id) => set({ ogMediaId: id })} defaultCategory={"social-og" as MediaCategory} />
        </div>
        <p className="text-[11px] text-muted-foreground">
          Choose images you uploaded in Website Management → Media Library. Draft images are visible only in
          preview until published.
        </p>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ About content ----
export type AboutDraft = {
  history: string; mission: string; vision: string;
  coverMediaId?: string | null;
  coreValues: { title: string; description: string }[];
  leadership: { name: string; role: string; bio: string; portraitMediaId?: string | null }[];
  principalMessage: { title: string; body: string };
  facilities: { name: string; description: string }[];
};

export function AboutContentEditor({ value, onChange }: { value: AboutDraft; onChange: (v: AboutDraft) => void }) {
  const set = (patch: Partial<AboutDraft>) => onChange({ ...value, ...patch });
  return (
    <div className="grid gap-5">
      <AreaField label="School history" rows={4} value={value.history ?? ""} onChange={(v) => set({ history: v })} />
      <MediaSlotField label="About page banner (campus image)" hint="Shown as the wide banner on the About page." mediaId={value.coverMediaId ?? null} onChange={(id) => set({ coverMediaId: id })} defaultCategory={"about-campus" as MediaCategory} />
      <div className="grid sm:grid-cols-2 gap-4">
        <AreaField label="Mission *" rows={3} value={value.mission ?? ""} onChange={(v) => set({ mission: v })} />
        <AreaField label="Vision" rows={3} value={value.vision ?? ""} onChange={(v) => set({ vision: v })} />
      </div>
      <ObjectListField label="Core values" items={(value.coreValues ?? []) as unknown as Record<string, string>[]} titleKey="title"
        fields={[{ key: "title", label: "Value" }, { key: "description", label: "What it means", area: true }]}
        onChange={(v) => set({ coreValues: v as unknown as AboutDraft["coreValues"] })} addLabel="Add value" />

      {/* Leadership profiles with portraits from the Media Library */}
      <div className="grid gap-2">
        <Label className="text-xs">Leadership profiles</Label>
        <div className="grid gap-3">
          {(value.leadership ?? []).map((l, i) => (
            <Card key={i}><CardContent className="p-3 grid gap-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-muted-foreground">{l.name || `Leader ${i + 1}`}</p>
                <Button variant="ghost" size="icon" className="w-8 h-8" aria-label="Remove leader"
                  onClick={() => set({ leadership: value.leadership.filter((_, j) => j !== i) })}>
                  <Trash2 className="w-4 h-4 text-destructive" aria-hidden />
                </Button>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <TextField label="Name" value={l.name ?? ""} onChange={(v) => set({ leadership: value.leadership.map((x, j) => (j === i ? { ...x, name: v } : x)) })} placeholder="Full name" />
                <TextField label="Role" value={l.role ?? ""} onChange={(v) => set({ leadership: value.leadership.map((x, j) => (j === i ? { ...x, role: v } : x)) })} placeholder="e.g. Principal" />
              </div>
              <AreaField label="Profile" rows={3} value={l.bio ?? ""} onChange={(v) => set({ leadership: value.leadership.map((x, j) => (j === i ? { ...x, bio: v } : x)) })} />
              <MediaSlotField label="Portrait" hint="Head-and-shoulders photograph from the media library." aspect="aspect-square"
                mediaId={l.portraitMediaId ?? null}
                onChange={(id) => set({ leadership: value.leadership.map((x, j) => (j === i ? { ...x, portraitMediaId: id } : x)) })}
                defaultCategory={"leadership" as MediaCategory} />
            </CardContent></Card>
          ))}
        </div>
        <Button variant="outline" size="sm" className="justify-self-start" onClick={() => set({ leadership: [...(value.leadership ?? []), { name: "", role: "", bio: "" }] })}>
          <Plus className="w-4 h-4 mr-1.5" aria-hidden /> Add leader
        </Button>
      </div>

      <div className="grid gap-1.5">
        <TextField label="Principal's message — title" value={value.principalMessage?.title ?? ""} onChange={(v) => set({ principalMessage: { ...(value.principalMessage ?? { title: "", body: "" }), title: v } })} />
        <AreaField label="Principal's message — body" rows={4} value={value.principalMessage?.body ?? ""} onChange={(v) => set({ principalMessage: { ...(value.principalMessage ?? { title: "", body: "" }), body: v } })} />
      </div>
      <ObjectListField label="Facilities" items={(value.facilities ?? []) as unknown as Record<string, string>[]} titleKey="name"
        fields={[{ key: "name", label: "Facility" }, { key: "description", label: "Description", area: true }]}
        onChange={(v) => set({ facilities: v as unknown as AboutDraft["facilities"] })} addLabel="Add facility" />
    </div>
  );
}

// --------------------------------------------------------- Academics content ----
export type AcademicsDraft = {
  intro: string; approach: string;
  coverMediaId?: string | null;
  levels: { name: string; description: string; subjects: string[] }[];
  departments: { name: string; description: string }[];
};

export function AcademicsContentEditor({ value, onChange }: { value: AcademicsDraft; onChange: (v: AcademicsDraft) => void }) {
  const set = (patch: Partial<AcademicsDraft>) => onChange({ ...value, ...patch });
  return (
    <div className="grid gap-5">
      <AreaField label="Introduction to academics" rows={2} value={value.intro ?? ""} onChange={(v) => set({ intro: v })} />
      <AreaField label="Teaching approach" rows={3} value={value.approach ?? ""} onChange={(v) => set({ approach: v })} />
      <MediaSlotField label="Academics page banner (classrooms &amp; labs)" hint="Shown as the wide banner on the Academics page." mediaId={value.coverMediaId ?? null} onChange={(id) => set({ coverMediaId: id })} defaultCategory={"academics" as MediaCategory} />
      <div className="grid gap-3">
        <Label className="text-xs">Levels &amp; programmes</Label>
        {(value.levels ?? []).map((lvl, i) => (
          <Card key={i}><CardContent className="p-3 grid gap-3">
            <div className="grid sm:grid-cols-2 gap-2">
              <TextField label="Level name" value={lvl.name ?? ""} onChange={(v) => set({ levels: (value.levels ?? []).map((x, j) => (j === i ? { ...x, name: v } : x)) })} />
              <StringListField label="Subjects" items={lvl.subjects ?? []} onChange={(subjects) => set({ levels: (value.levels ?? []).map((x, j) => (j === i ? { ...x, subjects } : x)) })} itemPlaceholder="Add subject…" />
            </div>
            <AreaField label="Description" rows={2} value={lvl.description ?? ""} onChange={(v) => set({ levels: (value.levels ?? []).map((x, j) => (j === i ? { ...x, description: v } : x)) })} />
            <button className="text-xs text-destructive underline underline-offset-4 justify-self-start"
              onClick={() => set({ levels: (value.levels ?? []).filter((_, j) => j !== i) })}>
              Remove level
            </button>
          </CardContent></Card>
        ))}
        <button className="text-sm font-medium underline underline-offset-4 text-primary justify-self-start"
          onClick={() => set({ levels: [...(value.levels ?? []), { name: "", description: "", subjects: [] }] })}>
          + Add level
        </button>
      </div>
      <ObjectListField label="Departments" items={(value.departments ?? []) as unknown as Record<string, string>[]} titleKey="name"
        fields={[{ key: "name", label: "Department" }, { key: "description", label: "Description", area: true }]}
        onChange={(v) => set({ departments: v as unknown as AcademicsDraft["departments"] })} addLabel="Add department" />
    </div>
  );
}

// --------------------------------------------------------- Admissions content ----
export type AdmissionsDraft = {
  session: string; classesAvailable: string[]; requirements: string[];
  coverMediaId?: string | null;
  procedure: { step: string; detail: string }[];
  requiredDocuments: string[]; entranceExamInfo: string; deadlines: string;
  feesNote: string; scholarships: string;
  faq: { q: string; a: string }[];
  contactEmail: string; contactPhone: string;
};

export function AdmissionsContentEditor({ value, onChange }: { value: AdmissionsDraft; onChange: (v: AdmissionsDraft) => void }) {
  const set = (patch: Partial<AdmissionsDraft>) => onChange({ ...value, ...patch });
  return (
    <div className="grid gap-5">
      <MediaSlotField label="Admissions banner image" hint="Wide banner shown on the Admissions page (1200×400 or larger)." mediaId={value.coverMediaId ?? null} onChange={(id) => set({ coverMediaId: id })} defaultCategory={"admissions-banner" as MediaCategory} />
      <div className="grid sm:grid-cols-2 gap-4">
        <TextField label="Current admission session *" value={value.session ?? ""} onChange={(v) => set({ session: v })} placeholder="e.g. 2026/2027 Academic Session" />
        <StringListField label="Classes admitting *" items={value.classesAvailable ?? []} onChange={(v) => set({ classesAvailable: v })} itemPlaceholder="Add class e.g. Primary 1" />
      </div>
      <StringListField label="Application requirements" items={value.requirements ?? []} onChange={(v) => set({ requirements: v })} itemPlaceholder="Add a requirement" />
      <ObjectListField label="Application procedure" items={(value.procedure ?? []) as unknown as Record<string, string>[]} titleKey="step"
        fields={[{ key: "step", label: "Step (e.g. 1. Submit an application)" }, { key: "detail", label: "Detail", area: true }]}
        onChange={(v) => set({ procedure: v as unknown as AdmissionsDraft["procedure"] })} addLabel="Add step" />
      <div className="grid sm:grid-cols-2 gap-4">
        <StringListField label="Required documents" items={value.requiredDocuments ?? []} onChange={(v) => set({ requiredDocuments: v })} itemPlaceholder="Add document" />
        <AreaField label="Entrance examination information" rows={2} value={value.entranceExamInfo ?? ""} onChange={(v) => set({ entranceExamInfo: v })} />
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <AreaField label="Deadlines" rows={2} value={value.deadlines ?? ""} onChange={(v) => set({ deadlines: v })} />
        <AreaField label="Fees & other charges" rows={2} value={value.feesNote ?? ""} onChange={(v) => set({ feesNote: v })} />
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <AreaField label="Scholarship information" rows={2} value={value.scholarships ?? ""} onChange={(v) => set({ scholarships: v })} />
        <div className="grid gap-4">
          <TextField label="Admissions contact email" type="email" value={value.contactEmail ?? ""} onChange={(v) => set({ contactEmail: v })} />
          <TextField label="Admissions contact phone" value={value.contactPhone ?? ""} onChange={(v) => set({ contactPhone: v })} />
        </div>
      </div>
      <ObjectListField label="Frequently asked questions" items={(value.faq ?? []) as unknown as Record<string, string>[]} titleKey="q"
        fields={[{ key: "q", label: "Question" }, { key: "a", label: "Answer", area: true }]}
        onChange={(v) => set({ faq: v as unknown as AdmissionsDraft["faq"] })} addLabel="Add question" />
    </div>
  );
}

// --------------------------------------------------------- Student life content ----
export type StudentLifeDraft = {
  intro: string; coverMediaId?: string | null;
  clubs: { name: string; description: string }[];
  activities: { name: string; description: string }[]; sports: string;
};

export function StudentLifeContentEditor({ value, onChange }: { value: StudentLifeDraft; onChange: (v: StudentLifeDraft) => void }) {
  const set = (patch: Partial<StudentLifeDraft>) => onChange({ ...value, ...patch });
  return (
    <div className="grid gap-5">
      <AreaField label="Introduction" rows={2} value={value.intro ?? ""} onChange={(v) => set({ intro: v })} />
      <MediaSlotField label="Student life page banner (clubs &amp; activities)" hint="Shown as the wide banner on the Student Life page." mediaId={value.coverMediaId ?? null} onChange={(id) => set({ coverMediaId: id })} defaultCategory={"student-life" as MediaCategory} />
      <ObjectListField label="Clubs &amp; societies" items={(value.clubs ?? []) as unknown as Record<string, string>[]} titleKey="name"
        fields={[{ key: "name", label: "Club" }, { key: "description", label: "Description", area: true }]}
        onChange={(v) => set({ clubs: v as unknown as StudentLifeDraft["clubs"] })} addLabel="Add club" />
      <ObjectListField label="Activities &amp; traditions" items={(value.activities ?? []) as unknown as Record<string, string>[]} titleKey="name"
        fields={[{ key: "name", label: "Activity" }, { key: "description", label: "Description", area: true }]}
        onChange={(v) => set({ activities: v as unknown as StudentLifeDraft["activities"] })} addLabel="Add activity" />
      <AreaField label="Sports programme" rows={2} value={value.sports ?? ""} onChange={(v) => set({ sports: v })} />
    </div>
  );
}

// --------------------------------------------------------------- Parents ----
export type ParentsDraft = { intro: string; communication: string; calendar: string };

export function ParentsContentEditor({ value, onChange }: { value: ParentsDraft; onChange: (v: ParentsDraft) => void }) {
  const set = (patch: Partial<ParentsDraft>) => onChange({ ...value, ...patch });
  return (
    <div className="grid gap-5">
      <AreaField label="Introduction for parents" rows={2} value={value.intro ?? ""} onChange={(v) => set({ intro: v })} />
      <AreaField label="Communication with parents" rows={3} value={value.communication ?? ""} onChange={(v) => set({ communication: v })} />
      <AreaField label="Term calendar note" rows={2} value={value.calendar ?? ""} onChange={(v) => set({ calendar: v })} />
    </div>
  );
}

// ---------------------------------------------------------- Contact ----
export type ContactDraft = { officeHours: string; note: string };

export function ContactContentEditor({ value, onChange }: { value: ContactDraft; onChange: (v: ContactDraft) => void }) {
  const set = (patch: Partial<ContactDraft>) => onChange({ ...value, ...patch });
  return (
    <div className="grid gap-5">
      <AreaField label="Office hours" rows={2} value={value.officeHours ?? ""} onChange={(v) => set({ officeHours: v })} />
      <AreaField label="Additional note" rows={2} value={value.note ?? ""} onChange={(v) => set({ note: v })} />
    </div>
  );
}

// ---------------------------------------------------------- Home extras ----
export type HomeExtrasDraft = {
  introduction: string;
  features: { title: string; description: string }[];
  stats: { label: string; value: string }[];
  testimonials: { name: string; role: string; quote: string }[];
  admissionAnnouncement: string;
};

export function HomeExtrasContentEditor({ value, onChange }: { value: HomeExtrasDraft; onChange: (v: HomeExtrasDraft) => void }) {
  const set = (patch: Partial<HomeExtrasDraft>) => onChange({ ...value, ...patch });
  return (
    <div className="grid gap-5">
      <AreaField label="School introduction" rows={3} value={value.introduction ?? ""} onChange={(v) => set({ introduction: v })} />
      <ObjectListField label="Key features" items={(value.features ?? []) as unknown as Record<string, string>[]} titleKey="title"
        fields={[{ key: "title", label: "Feature" }, { key: "description", label: "Description", area: true }]}
        onChange={(v) => set({ features: v as unknown as HomeExtrasDraft["features"] })} addLabel="Add feature" />
      <ObjectListField label="School statistics (only figures you verify)" items={(value.stats ?? []) as unknown as Record<string, string>[]} titleKey="label"
        fields={[{ key: "value", label: "Value" }, { key: "label", label: "Label" }]}
        onChange={(v) => set({ stats: v as unknown as HomeExtrasDraft["stats"] })} addLabel="Add statistic" />
      <ObjectListField label="Testimonials (parent-approved only)" items={(value.testimonials ?? []) as unknown as Record<string, string>[]} titleKey="name"
        fields={[{ key: "name", label: "Name" }, { key: "role", label: "Role" }, { key: "quote", label: "Quote", area: true }]}
        onChange={(v) => set({ testimonials: v as unknown as HomeExtrasDraft["testimonials"] })} addLabel="Add testimonial" />
      <AreaField label="Admission announcement (shows on the homepage)" rows={2} value={value.admissionAnnouncement ?? ""} onChange={(v) => set({ admissionAnnouncement: v })} />
    </div>
  );
}

// -------------------------------------------------- simple intro sections ----
export function IntroContentEditor({ value, onChange, label }: { value: { intro: string }; onChange: (v: { intro: string }) => void; label: string }) {
  return <AreaField label={label} rows={2} value={value.intro ?? ""} onChange={(v) => onChange({ intro: v })} />;
}

export function SectionEnableRow({
  label, isEnabled, isMandatory, onToggle, onLabel,
}: {
  label: string; isEnabled: boolean; isMandatory: boolean;
  onToggle: (v: boolean) => void; onLabel: (v: string) => void;
}) {
  return (
    <div className={`grid gap-3 rounded-lg border p-4 ${isMandatory ? "bg-muted/40" : ""}`}>
      <SwitchField
        label={label}
        hint={isMandatory ? "Mandatory section — always visible on the website" : undefined}
        checked={isEnabled}
        onChange={isMandatory ? () => undefined : onToggle}
      />
      {!isMandatory && (
        <TextField label="Navigation label" value={label} onChange={onLabel} placeholder="Label shown in the menu" />
      )}
    </div>
  );
}

export function PortalBadgeList() {
  return (
    <div className="flex flex-wrap gap-2">
      {["Student Portal", "Parent Portal", "Teacher Portal", "Administrator Portal", "Examinations & Results"].map((p) => (
        <Badge key={p} variant="secondary">{p}</Badge>
      ))}
    </div>
  );
}
