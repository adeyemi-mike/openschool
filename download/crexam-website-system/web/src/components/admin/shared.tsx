"use client";

// Shared plumbing for the Website Management module: the admin data type,
// the action runner (server-side validated), and reusable field editors that
// render every section's typed content — one editor engine, all sections.
import { useCallback, useState } from "react";
import { apiPost, useApi } from "@/lib/client";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Trash2, GripVertical, Loader2 } from "lucide-react";

export type AdminProfile = {
  id: string;
  templateKey: string;
  siteTitle: string | null;
  tagline: string | null;
  heroHeading: string | null;
  heroDescription: string | null;
  heroPrimaryCta: string | null;
  heroSecondaryCta: string | null;
  headingFont: string;
  primaryColor: string;
  secondaryColor: string | null;
  accentColor: string | null;
  logoMark: string | null;
  heroImage: string | null;
  // Uploaded-image slots (MediaAsset ids from the school's own media library)
  logoMediaId: string | null;
  heroMediaId: string | null;
  heroMobileMediaId: string | null;
  ogMediaId: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  publicationStatus: string;
  isEnabled: boolean;
  onboardingStep: number;
};

export type AdminSchool = {
  slug: string; name: string; abbreviation: string | null; motto: string | null;
  tagline: string | null; schoolType: string; address: string | null; city: string | null;
  country: string | null; contactEmail: string | null; contactPhone: string | null; whatsapp: string | null;
};

export type AdminSection = {
  id: string;
  sectionKey: string;
  navLabel: string;
  isEnabled: boolean;
  isMandatory: boolean;
  displayOrder: number;
  content: Record<string, unknown>;
};

export type AdminNews = {
  id: string; title: string; body: string; category: string; mediaId: string | null;
  isPublished: boolean; publishedAt: string | null; createdAt: string;
};

export type AdminGallery = {
  id: string; title: string; caption: string | null; category: string; mediaId: string | null;
  altText: string | null; gradientFrom: string; gradientTo: string; isPublished: boolean; displayOrder: number;
};

export type AdminEnquiry = {
  id: string; referenceCode: string;
  studentFirstName: string; studentLastName: string; studentDob: string | null;
  studentGender: string; classApplied: string;
  guardianName: string; guardianEmail: string; guardianPhone: string | null;
  guardianRelationship: string; previousSchool: string | null; address: string | null; notes: string | null;
  status: string; submittedAt: string;
};

export type AdminDomain = {
  id: string; domain: string; isVerified: boolean; isActive: boolean;
  verificationToken: string; requestedAt: string; verifiedAt: string | null;
};

export type AdminAudit = {
  id: string; action: string; detail: string | null; actorEmail: string | null; createdAt: string;
};

export type AdminData = {
  school: AdminSchool;
  profile: AdminProfile;
  sections: AdminSection[];
  news: AdminNews[];
  gallery: AdminGallery[];
  enquiries: AdminEnquiry[];
  domains: AdminDomain[];
  audit: AdminAudit[];
  readiness: { missing: string[] };
};

export type ActionErr = { data?: { missing?: string[] } };

export function useAdminData() {
  const { data, error, loading, refresh } = useApi<AdminData>("/api/admin/website");
  return { data, error, loading, refresh };
}

export function useAdminAction(refresh: () => void) {
  const [busy, setBusy] = useState<string | null>(null);
  const { toast } = useToast();

  const run = useCallback(
    async (action: string, payload: Record<string, unknown> = {}, label = action) => {
      setBusy(action);
      try {
        await apiPost("/api/admin/website", { action, payload });
        refresh();
        toast({ title: "Saved", description: describeAction(label) });
        return true;
      } catch (e) {
        const err = e as Error & ActionErr;
        if (err.data && Array.isArray(err.data.missing)) {
          toast({
            title: "Website incomplete",
            description: `Complete first: ${err.data.missing.slice(0, 4).join("; ")}`,
            variant: "destructive",
          });
        } else {
          toast({ title: "Failed", description: err.message || "The change was rejected", variant: "destructive" });
        }
        return false;
      } finally {
        setBusy(null);
      }
    },
    [refresh, toast]
  );

  return { run, busy };
}

function describeAction(label: string): string {
  const map: Record<string, string> = {
    "updateProfile": "Branding & homepage saved",
    "updateSchoolIdentity": "School identity saved",
    "updateSection": "Section content saved",
    "publish": "Website published",
    "unpublish": "Website unpublished",
    "setOnboardingStep": "Wizard progress saved",
    "newsCreate": "Announcement created",
    "newsUpdate": "Announcement saved",
    "newsDelete": "Announcement deleted",
    "galleryCreate": "Gallery image added",
    "galleryUpdate": "Gallery image saved",
    "galleryDelete": "Gallery image removed",
    "enquiryStatus": "Enquiry status updated",
    "domainAdd": "Domain requested",
    "domainVerify": "Domain verified",
    "domainActivate": "Domain activated",
    "domainDeactivate": "Domain deactivated",
    "domainRemove": "Domain removed",
    "reorderSections": "Navigation order saved",
  };
  return map[label] ?? "Change saved";
}

// ---------------------------------------------------------------------------
// Generic field editors
// ---------------------------------------------------------------------------

export function TextField({
  label, value, onChange, placeholder, type = "text", disabled,
}: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; type?: string; disabled?: boolean;
}) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs">{label}</Label>
      <Input value={value} type={type} placeholder={placeholder} disabled={disabled}
        onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function AreaField({
  label, value, onChange, rows = 3, placeholder,
}: { label: string; value: string; onChange: (v: string) => void; rows?: number; placeholder?: string }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs">{label}</Label>
      <Textarea rows={rows} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function ColorField({
  label, value, onChange,
}: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs">{label}</Label>
      <div className="flex gap-2 items-center">
        <input
          type="color"
          aria-label={`${label} colour picker`}
          className="w-10 h-9 rounded-md border cursor-pointer bg-background shrink-0"
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#2f7d5a"}
          onChange={(e) => onChange(e.target.value)}
        />
        <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder="#2f7d5a" className="font-mono text-xs" />
      </div>
    </div>
  );
}

export function StringListField({
  label, items, onChange, itemPlaceholder = "Add an item…",
}: { label: string; items: string[]; onChange: (v: string[]) => void; itemPlaceholder?: string }) {
  const [draft, setDraft] = useState("");
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs">{label}</Label>
      <ul className="grid gap-1.5">
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-2">
            <GripVertical className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0" aria-hidden />
            <Input value={item} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} className="text-sm" />
            <Button variant="ghost" size="icon" className="w-8 h-8 shrink-0" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`Remove ${label} item`}>
              <Trash2 className="w-4 h-4 text-destructive" aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <Input value={draft} placeholder={itemPlaceholder} onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && draft.trim()) { e.preventDefault(); onChange([...items, draft.trim()]); setDraft(""); }
          }} />
        <Button variant="outline" size="icon" className="shrink-0" aria-label="Add item"
          onClick={() => { if (draft.trim()) { onChange([...items, draft.trim()]); setDraft(""); } }}>
          <Plus className="w-4 h-4" aria-hidden />
        </Button>
      </div>
    </div>
  );
}

export type SubFieldSpec = { key: string; label: string; area?: boolean; placeholder?: string };

export function ObjectListField({
  label, items, fields, onChange, titleKey, addLabel = "Add entry",
}: {
  label: string;
  items: Record<string, string>[];
  fields: SubFieldSpec[];
  onChange: (v: Record<string, string>[]) => void;
  titleKey?: string;
  addLabel?: string;
}) {
  const blank = () => Object.fromEntries(fields.map((f) => [f.key, ""]));
  return (
    <div className="grid gap-2">
      <Label className="text-xs">{label}</Label>
      <div className="grid gap-3">
        {items.map((item, i) => (
          <Card key={i}><CardContent className="p-3 grid gap-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">
                {titleKey && item[titleKey] ? item[titleKey] : `Entry ${i + 1}`}
              </p>
              <Button variant="ghost" size="icon" className="w-8 h-8" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="Remove entry">
                <Trash2 className="w-4 h-4 text-destructive" aria-hidden />
              </Button>
            </div>
            <div className="grid sm:grid-cols-2 gap-2">
              {fields.map((f) => f.area ? (
                <div key={f.key} className="sm:col-span-2">
                  <Textarea rows={2} placeholder={f.placeholder ?? f.label} value={item[f.key] ?? ""}
                    onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, [f.key]: e.target.value } : x)))} />
                </div>
              ) : (
                <Input key={f.key} placeholder={f.placeholder ?? f.label} value={item[f.key] ?? ""}
                  onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, [f.key]: e.target.value } : x)))} />
              ))}
            </div>
          </CardContent></Card>
        ))}
      </div>
      <Button variant="outline" size="sm" className="justify-self-start" onClick={() => onChange([...items, blank()])}>
        <Plus className="w-4 h-4 mr-1.5" aria-hidden /> {addLabel}
      </Button>
    </div>
  );
}

export function SwitchField({
  label, checked, onChange, hint,
}: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg border p-3">
      <div>
        <Label className="text-sm">{label}</Label>
        {hint && <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
    </div>
  );
}

export function SaveBar({ onSave, busy, dirty, label = "Save changes" }: { onSave: () => void; busy: boolean; dirty: boolean; label?: string }) {
  return (
    <div className="flex items-center gap-3 pt-2">
      <Button onClick={onSave} disabled={busy || !dirty}>
        {busy && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden />}
        {label}
      </Button>
      {dirty && <p className="text-xs text-muted-foreground">Unsaved changes</p>}
    </div>
  );
}

// deep copy for content editing
export function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}
