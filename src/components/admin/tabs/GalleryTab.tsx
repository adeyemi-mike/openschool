"use client";

// Gallery manager — tenant-scoped media records. In this reference, tiles are
// generated from two school-approved colours; in production each item points
// to a school-scoped storage path with validated uploads.
import { useState } from "react";
import { useAdminAction, type AdminData, type AdminGallery } from "@/components/admin/shared";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Plus, Images, Trash2, Loader2 } from "lucide-react";
import { tileStyle } from "@/components/site/procedural";
import { formatDate } from "@/lib/client";

const CATEGORIES = ["Campus Life", "Academics", "Sports", "Clubs", "Events", "Culture", "STEM", "Library"];

export default function GalleryTab({ data, refresh }: { data: AdminData; refresh: () => void }) {
  const { run, busy } = useAdminAction(refresh);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({
    title: "", caption: "", category: "Campus Life",
    gradientFrom: data.profile.primaryColor, gradientTo: data.profile.secondaryColor ?? data.profile.primaryColor,
  });

  async function create() {
    const ok = await run("galleryCreate", { ...draft, isPublished: true, displayOrder: data.gallery.length }, "galleryCreate");
    if (ok) { setOpen(false); setDraft({ ...draft, title: "", caption: "" }); }
  }

  return (
    <div className="grid gap-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <p className="text-sm text-muted-foreground">
          {data.gallery.length} image{data.gallery.length === 1 ? "" : "s"} · published images appear on the public gallery.
        </p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="w-4 h-4 mr-1.5" aria-hidden /> Add gallery image</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader><DialogTitle>Add gallery image</DialogTitle></DialogHeader>
            <div className="grid gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="gal-title">Title *</Label>
                <Input id="gal-title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="gal-cap">Caption</Label>
                <Input id="gal-cap" value={draft.caption} onChange={(e) => setDraft({ ...draft, caption: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-1.5">
                  <Label htmlFor="gal-cat">Category</Label>
                  <Select value={draft.category} onValueChange={(v) => setDraft({ ...draft, category: v })}>
                    <SelectTrigger id="gal-cat"><SelectValue /></SelectTrigger>
                    <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1.5">
                  <Label>Tile colours</Label>
                  <div className="flex gap-2">
                    <input type="color" aria-label="Tile primary colour" className="w-9 h-9 rounded-md border cursor-pointer"
                      value={draft.gradientFrom} onChange={(e) => setDraft({ ...draft, gradientFrom: e.target.value })} />
                    <input type="color" aria-label="Tile secondary colour" className="w-9 h-9 rounded-md border cursor-pointer"
                      value={draft.gradientTo} onChange={(e) => setDraft({ ...draft, gradientTo: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="rounded-lg h-20 border" style={tileStyle(draft.gradientFrom, draft.gradientTo)} aria-hidden />
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={create} disabled={!draft.title.trim() || busy === "galleryCreate"}>
                  {busy === "galleryCreate" && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden />} Add image
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.gallery.length === 0 && <p className="text-sm text-muted-foreground italic">No gallery images yet.</p>}
        {data.gallery.map((g: AdminGallery) => (
          <Card key={g.id} className="overflow-hidden">
            <div className="aspect-[4/3]" style={tileStyle(g.gradientFrom, g.gradientTo)} role="img" aria-label={`${g.title}${g.caption ? ` — ${g.caption}` : ""}`} />
            <CardContent className="p-4">
              <p className="text-sm font-medium flex items-center justify-between gap-2">
                <span className="truncate">{g.title}</span>
                <Badge variant="secondary" className="shrink-0 text-[10px]">{g.category}</Badge>
              </p>
              {g.caption && <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{g.caption}</p>}
              <div className="flex items-center justify-between mt-3">
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Switch checked={g.isPublished} onCheckedChange={(v) => run("galleryUpdate", { id: g.id, isPublished: v }, "galleryUpdate")} aria-label={`Publish ${g.title}`} />
                  Published
                </label>
                <Button variant="ghost" size="icon" className="w-8 h-8" onClick={() => run("galleryDelete", { id: g.id }, "galleryDelete")} aria-label={`Delete ${g.title}`}>
                  <Trash2 className="w-4 h-4 text-destructive" aria-hidden />
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground mt-2 flex items-center gap-1"><Images className="w-3 h-3" aria-hidden /> order #{g.displayOrder + 1}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
