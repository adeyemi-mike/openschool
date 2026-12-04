"use client";

// Pages & Sections — enable/disable sections, rename navigation labels,
// reorder the menu, and edit each section's typed content.
import { useState } from "react";
import { useAdminAction, clone, type AdminData, type AdminSection } from "@/components/admin/shared";
import {
  AboutContentEditor, AcademicsContentEditor, StudentLifeContentEditor,
  ParentsContentEditor, ContactContentEditor, HomeExtrasContentEditor, IntroContentEditor,
  type AboutDraft, type AcademicsDraft, type StudentLifeDraft, type ParentsDraft,
  type ContactDraft, type HomeExtrasDraft,
} from "@/components/admin/editors";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ArrowUp, ArrowDown, Save, Loader2 } from "lucide-react";

const INTRO_LABELS: Record<string, string> = {
  news: "Introduction to the news page",
  gallery: "Introduction to the gallery page",
};

export default function SectionsTab({ data, refresh }: { data: AdminData; refresh: () => void }) {
  const { run, busy } = useAdminAction(refresh);
  const [selected, setSelected] = useState<string>(data.sections.find((s) => s.sectionKey !== "home-extras")?.sectionKey ?? "about");
  const [navState, setNavState] = useState(data.sections.map((s) => ({ ...s })));
  const [draft, setDraft] = useState<Record<string, unknown>>({});

  const section = data.sections.find((s) => s.sectionKey === selected);

  // Resync local navigation state and the selected section draft when the
  // server data or selection changes (render-phase sync pattern).
  const [syncKey, setSyncKey] = useState("");
  const nextKey = `${selected}:${data.sections.map((s) => `${s.id}:${s.content.length}:${s.navLabel ?? ""}`).join(",")}:${data.profile.publicationStatus}`;
  if (syncKey !== nextKey) {
    setSyncKey(nextKey);
    setNavState(data.sections.map((s) => ({ ...s })));
    if (section) setDraft(clone(section.content) as Record<string, unknown>);
  }

  const ordered = [...navState].filter((s) => s.sectionKey !== "home-extras").sort((a, b) => a.displayOrder - b.displayOrder);

  const move = (key: string, dir: -1 | 1) => {
    const idx = ordered.findIndex((s) => s.sectionKey === key);
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= ordered.length) return;
    const a = ordered[idx], b = ordered[swapIdx];
    const newOrder = navState.map((s) => {
      if (s.sectionKey === a.sectionKey) return { ...s, displayOrder: b.displayOrder };
      if (s.sectionKey === b.sectionKey) return { ...s, displayOrder: a.displayOrder };
      return s;
    });
    setNavState(newOrder);
    run("reorderSections", {
      order: newOrder.filter((s) => s.sectionKey !== "home-extras").map((s) => ({ sectionKey: s.sectionKey, displayOrder: s.displayOrder })),
    }, "reorderSections");
  };

  async function saveNavField(key: string, patch: Partial<AdminSection>) {
    setNavState((ns) => ns.map((s) => (s.sectionKey === key ? { ...s, ...patch } : s)));
    const payload: Record<string, unknown> = { sectionKey: key };
    if (patch.navLabel !== undefined) payload.navLabel = patch.navLabel;
    if (patch.isEnabled !== undefined) payload.isEnabled = patch.isEnabled;
    await run("updateSection", payload, "updateSection");
  }

  async function saveContent() {
    await run("updateSection", { sectionKey: selected, content: draft }, "updateSection");
  }

  return (
    <div className="grid lg:grid-cols-[320px_1fr] gap-6">
      {/* Section list with visibility & order */}
      <Card className="self-start">
        <CardContent className="p-4 grid gap-3">
          <p className="text-xs uppercase tracking-wide text-muted-foreground font-medium px-1">Website sections</p>
          {ordered.map((s) => (
            <div key={s.sectionKey} className={`rounded-lg border p-3 grid gap-2 ${selected === s.sectionKey ? "border-primary" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <button className="text-sm font-medium text-left min-w-0 truncate" onClick={() => setSelected(s.sectionKey)}>
                  {s.navLabel}
                  {s.isMandatory && <Badge variant="secondary" className="ml-2 text-[10px]">Mandatory</Badge>}
                </button>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" className="w-7 h-7" onClick={() => move(s.sectionKey, -1)} aria-label="Move up"><ArrowUp className="w-3.5 h-3.5" aria-hidden /></Button>
                  <Button variant="ghost" size="icon" className="w-7 h-7" onClick={() => move(s.sectionKey, 1)} aria-label="Move down"><ArrowDown className="w-3.5 h-3.5" aria-hidden /></Button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3">
                <Input
                  value={s.navLabel}
                  onChange={(e) => setNavState((ns) => ns.map((x) => (x.sectionKey === s.sectionKey ? { ...x, navLabel: e.target.value } : x)))}
                  onBlur={(e) => { if (e.target.value !== s.navLabel && !s.isMandatory) saveNavField(s.sectionKey, { navLabel: e.target.value }); }}
                  disabled={s.isMandatory}
                  className="h-8 text-xs"
                  aria-label={`Navigation label for ${s.navLabel}`}
                />
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground shrink-0">
                  <Switch
                    checked={s.isEnabled}
                    disabled={s.isMandatory || busy === "updateSection"}
                    onCheckedChange={(v) => saveNavField(s.sectionKey, { isEnabled: v })}
                    aria-label={`Show ${s.navLabel}`}
                  />
                  Visible
                </label>
              </div>
              <Button variant="ghost" size="sm" className="justify-start h-7 text-xs" onClick={() => setSelected(s.sectionKey)}>
                Edit content →
              </Button>
            </div>
          ))}
          <div className="rounded-lg border border-dashed p-3">
            <p className="text-sm font-medium">Homepage</p>
            <p className="text-xs text-muted-foreground mt-0.5">Hero text comes from Branding; the remaining homepage blocks are edited as “Homepage content”.</p>
            <Button variant="ghost" size="sm" className="justify-start h-7 text-xs mt-1" onClick={() => setSelected("home-extras")}>
              Edit homepage content →
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Content editor */}
      <Card>
        <CardContent className="p-6">
          {!section && selected !== "home-extras" && <p className="text-sm text-muted-foreground">Select a section.</p>}
          {selected === "about" && <AboutContentEditor value={draft as unknown as AboutDraft} onChange={setDraft as (v: AboutDraft) => void} />}
          {selected === "academics" && <AcademicsContentEditor value={draft as unknown as AcademicsDraft} onChange={setDraft as (v: AcademicsDraft) => void} />}
          {selected === "admissions" && (
            <p className="text-sm text-muted-foreground">
              Admissions content is managed in the <strong>Admissions</strong> tab of this module.
            </p>
          )}
          {selected === "student-life" && <StudentLifeContentEditor value={draft as unknown as StudentLifeDraft} onChange={setDraft as (v: StudentLifeDraft) => void} />}
          {selected === "parents" && <ParentsContentEditor value={draft as unknown as ParentsDraft} onChange={setDraft as (v: ParentsDraft) => void} />}
          {selected === "news" && <IntroContentEditor label={INTRO_LABELS.news} value={draft as { intro: string }} onChange={setDraft as (v: { intro: string }) => void} />}
          {selected === "gallery" && <IntroContentEditor label={INTRO_LABELS.gallery} value={draft as { intro: string }} onChange={setDraft as (v: { intro: string }) => void} />}
          {selected === "contact" && <ContactContentEditor value={draft as unknown as ContactDraft} onChange={setDraft as (v: ContactDraft) => void} />}
          {selected === "home-extras" && (
            <div className="grid gap-5">
              <div>
                <Label className="text-sm font-medium">Homepage content</Label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Introduction, key features, statistics, testimonials and the admission announcement.
                  Never fill statistics or testimonials you have not verified — empty blocks are hidden.
                </p>
              </div>
              <HomeExtrasContentEditor value={draft as unknown as HomeExtrasDraft} onChange={setDraft as (v: HomeExtrasDraft) => void} />
            </div>
          )}

          {selected !== "admissions" && (
            <div className="pt-4 border-t mt-6">
              <Button onClick={saveContent} disabled={busy === "updateSection"}>
                {busy === "updateSection" ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden /> : <Save className="w-4 h-4 mr-1.5" aria-hidden />}
                Save {selected === "home-extras" ? "homepage" : "section"} content
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
