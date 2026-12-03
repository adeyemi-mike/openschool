"use client";

// Branding tab — colours, logo mark, hero and typography via reusable
// design tokens only (validated server-side; never arbitrary CSS).
import { useState } from "react";
import { useAdminAction, type AdminData } from "@/components/admin/shared";
import { BrandingEditor, type BrandingDraft } from "@/components/admin/editors";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Save, Loader2 } from "lucide-react";

export default function BrandingTab({ data, refresh }: { data: AdminData; refresh: () => void }) {
  const { run, busy } = useAdminAction(refresh);
  const [draft, setDraft] = useState<BrandingDraft>(data.profile);
  const [lastData, setLastData] = useState(data);
  if (data !== lastData) {
    setLastData(data);
    setDraft(data.profile);
  }

  return (
    <div className="grid xl:grid-cols-[1.6fr_1fr] gap-6">
      <Card>
        <CardContent className="p-6 grid gap-5">
          <p className="text-xs text-muted-foreground">
            Branding uses validated colour values and approved design tokens — custom CSS or JavaScript is never accepted.
          </p>
          <BrandingEditor value={draft} onChange={setDraft} />
          <div className="border-t pt-4">
            <Button onClick={() => run("updateProfile", draft as unknown as Record<string, unknown>, "updateProfile")} disabled={busy === "updateProfile"}>
              {busy === "updateProfile" ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden /> : <Save className="w-4 h-4 mr-1.5" aria-hidden />}
              Save branding
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Live preview card */}
      <Card className="self-start">
        <CardContent className="p-0 overflow-hidden">
          <p className="text-xs uppercase tracking-wide text-muted-foreground font-medium p-4 pb-2">Brand preview</p>
          <div className="px-4 pb-4 grid gap-3">
            <div className="rounded-lg p-4 text-white" style={{ background: `linear-gradient(120deg, ${draft.primaryColor}, ${draft.secondaryColor || draft.primaryColor})` }}>
              <p className="font-semibold" style={{ fontFamily: draft.headingFont === "sans" ? "inherit" : "Georgia, serif" }}>
                {draft.siteTitle || data.school.name}
              </p>
              <p className="text-xs opacity-80 mt-0.5">{draft.heroHeading || "Your hero heading appears here"}</p>
              <div className="flex gap-2 mt-3">
                <span className="px-3 py-1.5 rounded-md bg-white text-neutral-900 text-xs font-medium">{draft.heroPrimaryCta || "Primary CTA"}</span>
                <span className="px-3 py-1.5 rounded-md border border-white/60 text-xs font-medium">{draft.heroSecondaryCta || "Secondary CTA"}</span>
              </div>
            </div>
            <div className="flex gap-2">
              {["Primary", "Secondary", "Accent"].map((l, i) => (
                <div key={l} className="flex-1 text-center">
                  <div className="h-10 rounded-md border" style={{ background: [draft.primaryColor, draft.secondaryColor, draft.accentColor][i] || "#e4e4e7" }} />
                  <p className="text-[10px] text-muted-foreground mt-1">{l}</p>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
