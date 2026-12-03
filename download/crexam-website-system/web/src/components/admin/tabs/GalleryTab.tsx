"use client";

// Gallery manager — tenant-scoped gallery items. Images come from the
// school's own Media Library (chosen with the picker, never duplicated);
// each item carries a caption and accessibility alt text. When no image is
// set, the approved two-colour procedural tile is used as the fallback.
import { useState } from "react";
import { useAdminAction, type AdminData, type AdminGallery } from "@/components/admin/shared";
import { MediaPickerDialog } from "@/components/admin/MediaPicker";
import type { MediaAssetDTO } from "@/lib/media";
import { useApi } from "@/lib/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Plus, Images, Trash2, Loader2, ImagePlus } from "lucide-react";
import { tileStyle } from "@/components/site/procedural";
import { formatDate } from "@/lib/client";

const CATEGORIES = ["Campus Life", "Academics", "Sports", "Clubs", "Events", "Culture", "STEM", "Library"];

/** Render one gallery tile: the chosen image when set, the procedural tile otherwise. */
function GalleryTile({ g }: { g: Pick<AdminGallery, "mediaId" | "title" | "caption" | "altText" | "gradientFrom" | "gradientTo"> }) {
  const { data } = useApi<{ media: MediaAssetDTO }>(g.mediaId ? `/api/admin/website/media/${g.mediaId}` : null);
  const m = data && data.media.id === g.mediaId ? data.media : null;
  if (m) {
    return (
      <div className="aspect-[4/3] relative overflow-hidden bg-muted">
        <img
          src={m.urls.desktop ?? m.urls.original}
          alt={g.altText || m.altText || g.title}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      </div>
    );
  }
  return <div className="aspect-[4/3]" style={tileStyle(g.gradientFrom, g.gradientTo)} role="img" aria-label={`${g.title}${g.caption ? ` — ${g.caption}` : ""}`} />;
}

export default function GalleryTab({ data, refresh }: { data: AdminData; refresh: () => void }) {
  const { run, busy } = useAdminAction(refresh);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({
    title: "", caption: "", altText: "", category: "Campus Life", mediaId: null as string | null,
    gradientFrom: data.profile.primaryColor, gradientTo: data.profile.secondaryColor ?? data.profile.primaryColor,
  });

  async function create() {
    const ok = await run("galleryCreate", { ...draft, isPublished: true, displayOrder: data.gallery.length }, "galleryCreate");
    if (ok) { setOpen(false); setDraft({ ...draft, title: "", caption: "", altText: "", mediaId: null }); }
  }

  return (
    <div className="grid gap-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <p className="text-sm text-muted-foreground">
          {data.gallery.length} image{data.gallery.length === 1 ? "" : "s"} · each image is chosen from the school's media library; captions and alt text are shown on the public gallery.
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
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-1.5">
                  <Label htmlFor="gal-cap">Caption</Label>
                  <Input id="gal-cap" value={draft.caption} onChange={(e) => setDraft({ ...draft, caption: e.target.value })} placeholder="Shown under the photo" />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="gal-alt">Alt text (accessibility)</Label>
                  <Input id="gal-alt" value={draft.altText} onChange={(e) => setDraft({ ...draft, altText: e.target.value })} placeholder="Read by screen readers" />
                </div>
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
                  <Label>Tile colours (no-image fallback)</Label>
                  <div className="flex gap-2">
                    <input type="color" aria-label="Tile primary colour" className="w-9 h-9 rounded-md border cursor-pointer"
                      value={draft.gradientFrom} onChange={(e) => setDraft({ ...draft, gradientFrom: e.target.value })} />
                    <input type="color" aria-label="Tile secondary colour" className="w-9 h-9 rounded-md border cursor-pointer"
                      value={draft.gradientTo} onChange={(e) => setDraft({ ...draft, gradientTo: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs">Image (from the media library)</Label>
                {draft.mediaId ? (
                  <MediaPickPreview mediaId={draft.mediaId} onClear={() => setDraft({ ...draft, mediaId: null })} />
                ) : (
                  <div className="rounded-lg h-20 border" style={tileStyle(draft.gradientFrom, draft.gradientTo)} aria-hidden />
                )}
              </div>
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
          <GalleryCard key={g.id} g={g} run={run} busy={busy} />
        ))}
      </div>
    </div>
  );
}

function MediaPickPreview({ mediaId, onClear }: { mediaId: string; onClear: () => void }) {
  const { data } = useApi<{ media: MediaAssetDTO }>(`/api/admin/website/media/${mediaId}`);
  const m = data?.media ?? null;
  return (
    <div className="flex items-center gap-3 rounded-lg border p-2">
      {m && <img src={m.urls.thumb ?? m.urls.original} alt={m.altText ?? m.title} className="w-16 h-16 rounded-md object-cover" />}
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium truncate">{m?.title ?? "Loading…"}</p>
        <p className="text-[11px] text-muted-foreground">{m ? `${m.width ?? "?"}×${m.height ?? "?"} · ${m.status}` : ""}</p>
      </div>
      <Button type="button" size="sm" variant="ghost" onClick={onClear}>Clear</Button>
    </div>
  );
}

function GalleryCard({ g, run, busy }: {
  g: AdminGallery;
  run: (a: string, p: Record<string, unknown>, l: string) => Promise<boolean>;
  busy: string | null;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  return (
    <Card className="overflow-hidden">
      <GalleryTile g={g} />
      <CardContent className="p-4">
        <p className="text-sm font-medium flex items-center justify-between gap-2">
          <span className="truncate">{g.title}</span>
          <Badge variant="secondary" className="shrink-0 text-[10px]">{g.category}</Badge>
        </p>
        {g.caption && <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{g.caption}</p>}
        {g.altText && <p className="text-[11px] text-muted-foreground/80 mt-0.5 line-clamp-1 italic">Alt: {g.altText}</p>}
        <div className="flex items-center justify-between mt-3">
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Switch checked={g.isPublished} onCheckedChange={(v) => run("galleryUpdate", { id: g.id, isPublished: v }, "galleryUpdate")} aria-label={`Publish ${g.title}`} />
            Published
          </label>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="w-8 h-8" onClick={() => setPickerOpen(true)} aria-label={`Change image for ${g.title}`}>
              <ImagePlus className="w-4 h-4" aria-hidden />
            </Button>
            <Button variant="ghost" size="icon" className="w-8 h-8" onClick={() => run("galleryDelete", { id: g.id }, "galleryDelete")} aria-label={`Delete ${g.title}`}>
              <Trash2 className="w-4 h-4 text-destructive" aria-hidden />
            </Button>
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground mt-2 flex items-center gap-1"><Images className="w-3 h-3" aria-hidden /> order #{g.displayOrder + 1}{g.mediaId ? " · library image" : " · colour tile"}</p>
        <MediaPickerDialog
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          title={`Image for “${g.title}”`}
          defaultCategory="gallery"
          onSelect={(m) => run("galleryUpdate", { id: g.id, mediaId: m.id }, "galleryUpdate")}
        />
      </CardContent>
    </Card>
  );
}
