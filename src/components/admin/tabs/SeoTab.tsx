"use client";

// SEO settings — per-school metadata + a Google-style snippet preview.
import { useState } from "react";
import { useAdminAction, type AdminData } from "@/components/admin/shared";
import { TextField, AreaField } from "@/components/admin/shared";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Save, Loader2, Search } from "lucide-react";

export default function SeoTab({ data, refresh }: { data: AdminData; refresh: () => void }) {
  const { run, busy } = useAdminAction(refresh);
  const [draft, setDraft] = useState(() => ({ seoTitle: data.profile.seoTitle ?? "", seoDescription: data.profile.seoDescription ?? "" }));
  const [lastData, setLastData] = useState(data);
  if (data !== lastData) {
    setLastData(data);
    setDraft({ seoTitle: data.profile.seoTitle ?? "", seoDescription: data.profile.seoDescription ?? "" });
  }

  const title = draft.seoTitle || data.profile.siteTitle || data.school.name;
  const desc = draft.seoDescription || data.profile.tagline || "";
  const url = `creexam.app/site/${data.school.slug}`;

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <Card>
        <CardContent className="p-6 grid gap-5">
          <TextField label="Page title (SEO)" value={draft.seoTitle} onChange={(v) => setDraft({ ...draft, seoTitle: v })} placeholder={`e.g. ${data.school.name} | ${data.school.schoolType} School`} />
          <AreaField label="Meta description" rows={4} value={draft.seoDescription} onChange={(v) => setDraft({ ...draft, seoDescription: v })} placeholder="One or two sentences summarising your school for search results." />
          <div>
            <Button onClick={() => run("updateProfile", draft, "updateProfile")} disabled={busy === "updateProfile"}>
              {busy === "updateProfile" ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden /> : <Save className="w-4 h-4 mr-1.5" aria-hidden />} Save SEO settings
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="self-start">
        <CardContent className="p-6 grid gap-4">
          <h3 className="font-semibold flex items-center gap-2"><Search className="w-4 h-4 text-primary" aria-hidden /> Search result preview</h3>
          <div className="rounded-lg border p-4">
            <p className="text-xs text-emerald-700 truncate">{url}</p>
            <p className="text-lg text-blue-700 truncate mt-0.5">{title}</p>
            <p className="text-sm text-neutral-600 line-clamp-2 mt-1">{desc || "No meta description yet — search engines will improvise. Add one above."}</p>
          </div>
          <p className="text-xs text-muted-foreground">
            In production, each published website serves its own title, description, canonical URL and Open Graph
            tags from its verified public domain; draft previews carry no-index directives.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
