"use client";

// Website Management → Media Library.
// The school's own image library: upload, preview, organise, reuse, replace
// and delete — every asset tenant-scoped. All mutations go through the
// session-scoped admin API; a school can never see another school's files.
import { useState } from "react";
import { apiUpload, useApi, formatDate } from "@/lib/client";
import { MEDIA_CATEGORIES, MEDIA_CATEGORY_LABELS, MEDIA_VARIANTS, type MediaAssetDTO, type MediaCategory } from "@/lib/media";
import { useToast } from "@/hooks/use-toast";
import { MediaThumb, UploadPanel } from "@/components/admin/MediaPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { ImagePlus, Search, Trash2, Loader2, Replace, Info, Clock } from "lucide-react";

async function apiJson<T>(path: string, method: "PATCH" | "DELETE", body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error((data && (data.error as string)) || `Request failed (${res.status})`);
  return data as T;
}

export default function MediaLibraryTab() {
  const { toast } = useToast();
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<MediaAssetDTO | null>(null);
  const [replacing, setReplacing] = useState(false);

  const query = `/api/admin/website/media?${category !== "all" ? `category=${category}` : ""}${status !== "all" ? `${category !== "all" ? "&" : ""}status=${status}` : ""}${q ? `${(category !== "all" || status !== "all") ? "&" : ""}q=${encodeURIComponent(q)}` : ""}`;
  const { data, refresh, loading } = useApi<{ media: MediaAssetDTO[]; total: number }>(query);
  const media = data?.media ?? [];
  const stats = { total: data?.total ?? 0, published: media.filter((m) => m.status === "published").length, drafts: media.filter((m) => m.status === "draft").length };

  async function patch(id: string, payload: Record<string, unknown>, okMessage: string) {
    try {
      await apiJson(`/api/admin/website/media/${id}`, "PATCH", payload);
      toast({ title: "Saved", description: okMessage });
      refresh();
      if (selected?.id === id) {
        const fresh = await fetch(`/api/admin/website/media/${id}`, { credentials: "same-origin" }).then((r) => r.json());
        if (fresh?.media) setSelected(fresh.media);
      }
    } catch (e) {
      toast({ title: "Rejected", description: (e as Error).message, variant: "destructive" });
    }
  }

  async function remove(m: MediaAssetDTO) {
    try {
      await apiJson(`/api/admin/website/media/${m.id}`, "DELETE");
      toast({ title: "Deleted", description: `${m.title} was removed from the library.` });
      if (selected?.id === m.id) setSelected(null);
      refresh();
    } catch (e) {
      toast({ title: "Cannot delete", description: (e as Error).message, variant: "destructive" });
    }
  }

  async function replaceFile(m: MediaAssetDTO, file: File) {
    setReplacing(true);
    try {
      const form = new FormData();
      form.set("file", file);
      const res = await apiUpload<{ media: MediaAssetDTO }>(`/api/admin/website/media/${m.id}/replace`, form);
      toast({ title: "Image replaced", description: `${m.title} now uses the new file — every place it is used updates automatically.` });
      setSelected(res.media);
      refresh();
    } catch (e) {
      toast({ title: "Replacement rejected", description: (e as Error).message, variant: "destructive" });
    } finally {
      setReplacing(false);
    }
  }

  return (
    <div className="grid gap-6">
      <div className="grid xl:grid-cols-[1.2fr_1fr] gap-6">
        {/* ---- Upload ---- */}
        <Card>
          <CardContent className="p-5 grid gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold flex items-center gap-1.5">
                <ImagePlus className="w-4 h-4" aria-hidden /> Upload a new image
              </h2>
              <Badge variant="secondary" className="text-[10px]">max 8 MB · JPEG / PNG / WebP</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Files are validated (type, size, dimensions), stored in your school's own folder, and responsive
              variants (desktop / mobile / thumbnail / Open Graph) are generated automatically.
            </p>
            <UploadPanel defaultCategory={undefined} onUploaded={() => refresh()} />
          </CardContent>
        </Card>

        {/* ---- Stats ---- */}
        <Card className="self-start">
          <CardContent className="p-5 grid gap-3">
            <h2 className="text-sm font-semibold">Library summary</h2>
            <dl className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg border p-3">
                <dd className="text-2xl font-bold">{stats.total}</dd>
                <dt className="text-[11px] text-muted-foreground mt-0.5">total images</dt>
              </div>
              <div className="rounded-lg border p-3">
                <dd className="text-2xl font-bold text-primary">{stats.published}</dd>
                <dt className="text-[11px] text-muted-foreground mt-0.5">published</dt>
              </div>
              <div className="rounded-lg border p-3">
                <dd className="text-2xl font-bold">{stats.drafts}</dd>
                <dt className="text-[11px] text-muted-foreground mt-0.5">draft (private)</dt>
              </div>
            </dl>
            <p className="text-xs text-muted-foreground flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden />
              Draft images stay private — only your school's administrators can see them. Published images are
              served to website visitors. Deleting is blocked while an image is in use somewhere on the website.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* ---- Filters ---- */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={q} placeholder="Search title, description or alt text…" className="pl-8 h-8 text-sm" onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="h-8 w-[210px] text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {MEDIA_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{MEDIA_CATEGORY_LABELS[c]}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-8 w-[150px] text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="published">Published</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* ---- Grid ---- */}
      {loading && <p className="text-sm text-muted-foreground">Loading the media library…</p>}
      {!loading && media.length === 0 && (
        <p className="text-sm text-muted-foreground italic py-8 text-center">No images match — upload your first image above.</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {media.map((m) => (
          <Card key={m.id} className="overflow-hidden">
            <button className="block w-full text-left" onClick={() => setSelected(m)} aria-label={`Open ${m.title}`}>
              <div className="aspect-[4/3] bg-muted relative">
                <MediaThumb media={m} className="w-full h-full object-cover" />
                {m.status === "draft" && <Badge className="absolute top-2 left-2" variant="secondary">Draft</Badge>}
                {m.inUseBy.length > 0 && (
                  <Badge className="absolute top-2 right-2 text-[10px]" title={m.inUseBy.join("; ")}>In use ×{m.inUseBy.length}</Badge>
                )}
              </div>
              <div className="p-3">
                <p className="text-sm font-medium truncate">{m.title}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{MEDIA_CATEGORY_LABELS[m.category as MediaCategory] ?? m.category}</p>
                <p className="text-[11px] text-muted-foreground mt-1 flex items-center gap-1">
                  <Clock className="w-3 h-3" aria-hidden /> {formatDate(m.uploadedAt)}
                  {m.width && m.height ? ` · ${m.width}×${m.height}` : ""}
                </p>
              </div>
            </button>
            <CardContent className="p-2 pt-0 flex items-center justify-between border-t">
              <Button
                size="sm" variant={m.status === "published" ? "outline" : "default"}
                className="h-7 text-xs"
                onClick={() => patch(m.id, { status: m.status === "published" ? "draft" : "published" }, m.status === "published" ? "Image set back to draft (private)." : "Image published — usable on the website.")}
              >
                {m.status === "published" ? "Unpublish" : "Publish"}
              </Button>
              <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive" onClick={() => remove(m)} aria-label={`Delete ${m.title}`}>
                <Trash2 className="w-3.5 h-3.5" aria-hidden />
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ---- Detail / edit dialog ---- */}
      <Dialog open={!!selected} onOpenChange={(v) => !v && setSelected(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          {selected && <MediaEditor media={selected} onPatch={(payload, msg) => patch(selected.id, payload, msg)} onReplace={(f) => replaceFile(selected, f)} onDelete={() => remove(selected)} replacing={replacing} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MediaEditor({ media, onPatch, onReplace, onDelete, replacing }: {
  media: MediaAssetDTO;
  onPatch: (payload: Record<string, unknown>, okMessage: string) => Promise<void>;
  onReplace: (file: File) => void;
  onDelete: () => void;
  replacing: boolean;
}) {
  const [title, setTitle] = useState(media.title);
  const [description, setDescription] = useState(media.description ?? "");
  const [altText, setAltText] = useState(media.altText ?? "");
  const [category, setCategory] = useState<MediaCategory>(media.category as MediaCategory);
  const [focalX, setFocalX] = useState(Math.round(media.focalX * 100));
  const [focalY, setFocalY] = useState(Math.round(media.focalY * 100));
  const [busy, setBusy] = useState(false);
  const [replaceOpen, setReplaceOpen] = useState(false);

  const dirtyMeta = title !== media.title || description !== (media.description ?? "") || altText !== (media.altText ?? "") || category !== media.category;
  const dirtyFocal = focalX !== Math.round(media.focalX * 100) || focalY !== Math.round(media.focalY * 100);

  async function saveMeta() {
    setBusy(true);
    await onPatch({ title, description, altText, category }, "Image details saved.");
    setBusy(false);
  }
  async function saveFocal() {
    setBusy(true);
    await onPatch({ focalX: focalX / 100, focalY: focalY / 100 }, "Focal point saved — thumbnails and social crops re-generated.");
    setBusy(false);
  }

  return (
    <div className="grid gap-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 flex-wrap">
          {media.title}
          <Badge variant={media.status === "published" ? "default" : "secondary"}>{media.status}</Badge>
        </DialogTitle>
      </DialogHeader>

      <div className="grid sm:grid-cols-[1.4fr_1fr] gap-4">
        <div className="grid gap-2">
          <div className="rounded-lg border bg-muted overflow-hidden aspect-video relative">
            <img
              src={media.urls.desktop ?? media.urls.original}
              alt={media.altText ?? media.title}
              className="w-full h-full object-cover"
              style={{ objectPosition: `${focalX}% ${focalY}%` }}
            />
            <button
              type="button"
              className="absolute w-2.5 h-2.5 rounded-full border-2 border-white shadow bg-destructive/60 -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${focalX}%`, top: `${focalY}%` }}
              aria-label="Focal point"
              tabIndex={-1}
            />
          </div>
          <p className="text-[11px] text-muted-foreground">
            {media.width && media.height ? `${media.width}×${media.height} · ` : ""}
            {(media.sizeBytes / 1024).toFixed(0)} KB · {media.mimeType.replace("image/", "").toUpperCase()}
            {media.originalName ? ` · ${media.originalName}` : ""}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {MEDIA_VARIANTS.filter((v) => media.urls[v]).map((v) => (
              <a key={v} href={media.urls[v]} target="_blank" rel="noreferrer" className="text-[11px] underline underline-offset-2 text-muted-foreground hover:text-foreground">
                {v}
              </a>
            ))}
          </div>
          {media.inUseBy.length > 0 && (
            <p className="text-[11px] text-muted-foreground rounded-md border bg-muted/40 p-2">
              Used by: {media.inUseBy.join("; ")} — deleting is blocked until removed from those places.
            </p>
          )}
          <p className="text-[11px] text-muted-foreground">Uploaded by {media.uploadedBy ?? "—"} on {formatDate(media.uploadedAt)}</p>
        </div>

        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label className="text-xs">Title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs">Caption / description</Label>
            <Input value={description} placeholder="Shown with the image on the website" onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs">Alternative text (accessibility)</Label>
            <Input value={altText} placeholder="Read aloud by screen readers" onChange={(e) => setAltText(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs">Category</Label>
            <Select value={category} onValueChange={(v) => setCategory(v as MediaCategory)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {MEDIA_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{MEDIA_CATEGORY_LABELS[c]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button size="sm" onClick={saveMeta} disabled={busy || !dirtyMeta || title.trim().length < 2}>
            {busy && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden />} Save details
          </Button>

          <div className="border-t pt-3 grid gap-2">
            <Label className="text-xs">Focal point (how the image is cropped)</Label>
            <div className="grid gap-1">
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <span className="w-4">X</span>
                <Slider value={[focalX]} min={0} max={100} step={1} onValueChange={([v]) => setFocalX(v)} aria-label="Horizontal focal point" />
                <span className="w-8 text-right">{focalX}%</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <span className="w-4">Y</span>
                <Slider value={[focalY]} min={0} max={100} step={1} onValueChange={([v]) => setFocalY(v)} aria-label="Vertical focal point" />
                <span className="w-8 text-right">{focalY}%</span>
              </div>
            </div>
            <Button size="sm" variant="outline" onClick={saveFocal} disabled={busy || !dirtyFocal}>
              {busy && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden />} Reposition &amp; regenerate crops
            </Button>
          </div>

          <div className="border-t pt-3 grid gap-2">
            <Dialog open={replaceOpen} onOpenChange={setReplaceOpen}>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline">
                  <Replace className="w-4 h-4 mr-1.5" aria-hidden /> Replace file
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader><DialogTitle>Replace the image file</DialogTitle></DialogHeader>
                <p className="text-xs text-muted-foreground">
                  The image keeps its title, alt text, category and every place it is used — only the picture itself
                  changes. The previous file is removed.
                </p>
                <ReplaceForm onPick={(f) => { setReplaceOpen(false); onReplace(f); }} busy={replacing} />
              </DialogContent>
            </Dialog>
            <Button size="sm" variant="ghost" className="text-destructive" onClick={onDelete} disabled={media.inUseBy.length > 0}>
              <Trash2 className="w-4 h-4 mr-1.5" aria-hidden /> Delete image
              {media.inUseBy.length > 0 && <span className="text-[10px] font-normal">(in use)</span>}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ReplaceForm({ onPick, busy }: { onPick: (f: File) => void; busy: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  return (
    <div className="grid gap-3">
      <Input type="file" accept="image/jpeg,image/png,image/webp,image/svg+xml" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      {file && <p className="text-xs text-muted-foreground">{file.name} · {(file.size / 1024).toFixed(0)} KB</p>}
      <Button size="sm" disabled={!file || busy} onClick={() => file && onPick(file)}>
        {busy && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden />} Upload replacement
      </Button>
    </div>
  );
}
