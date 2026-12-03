"use client";

// Media Library picker — lets admins choose any image from their school's own
// media library while configuring the website (branding slots, news covers,
// gallery items, section covers). Reusing an image never duplicates it; every
// candidate comes from the tenant-scoped library endpoint, so no other
// school's assets can ever be listed or selected here.
import { useEffect, useRef, useState } from "react";
import { apiUpload, useApi, formatDate } from "@/lib/client";
import { MEDIA_CATEGORIES, MEDIA_CATEGORY_LABELS, type MediaAssetDTO, type MediaCategory } from "@/lib/media";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ImagePlus, Search, Upload, Check, Loader2, X } from "lucide-react";

export function MediaThumb({ media, className = "" }: { media: MediaAssetDTO | null; className?: string }) {
  if (!media) return null;
  return (
    <img
      src={media.urls.thumb ?? media.urls.original}
      alt={media.altText ?? media.title}
      className={className}
      loading="lazy"
    />
  );
}

/** Compact upload panel used by the picker and the Media Library tab. */
export function UploadPanel({
  defaultCategory,
  onUploaded,
}: {
  defaultCategory?: MediaCategory;
  onUploaded: (m: MediaAssetDTO) => void;
}) {
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [altText, setAltText] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<MediaCategory>(defaultCategory ?? "gallery");
  const [status, setStatus] = useState<"draft" | "published">("published");
  const [busy, setBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) { setPreviewUrl(null); return; }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function upload() {
    if (!file) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("title", title || file.name.replace(/\.[^.]+$/, ""));
      form.set("altText", altText);
      form.set("description", description);
      form.set("category", category);
      form.set("status", status);
      const res = await apiUpload<{ media: MediaAssetDTO }>("/api/admin/website/media", form);
      toast({ title: "Uploaded", description: `${res.media.title} added to the media library.` });
      onUploaded(res.media);
      setFile(null); setTitle(""); setAltText(""); setDescription("");
      if (fileRef.current) fileRef.current.value = "";
    } catch (e) {
      toast({ title: "Upload rejected", description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-3">
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="grid gap-1.5">
          <Label className="text-xs">Image file (JPEG, PNG, WebP{category === "logo-favicon" ? " or SVG" : ""} · max 8 MB)</Label>
          <div className="flex items-center gap-2">
            <Input
              ref={fileRef}
              type="file"
              accept={category === "logo-favicon" ? "image/jpeg,image/png,image/webp,image/svg+xml" : "image/jpeg,image/png,image/webp"}
              className="text-xs"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>
          {file && <p className="text-[11px] text-muted-foreground">{file.name} · {(file.size / 1024).toFixed(0)} KB</p>}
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
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="grid gap-1.5">
          <Label className="text-xs">Title</Label>
          <Input value={title} placeholder="Shown in the media library" onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label className="text-xs">Alternative text (screen readers)</Label>
          <Input value={altText} placeholder="Describe the image for accessibility" onChange={(e) => setAltText(e.target.value)} />
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label className="text-xs">Caption / description</Label>
        <Input value={description} placeholder="Optional caption shown with the image" onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 text-xs">
          <Select value={status} onValueChange={(v) => setStatus(v as "draft" | "published")}>
            <SelectTrigger className="h-7 w-[130px] text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="published">Published — usable</SelectItem>
              <SelectItem value="draft">Draft — private</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button size="sm" onClick={upload} disabled={!file || busy}>
          {busy ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden /> : <Upload className="w-4 h-4 mr-1.5" aria-hidden />}
          Upload to library
        </Button>
      </div>
    </div>
  );
}

/** The picker dialog: browse + search the school's own library and pick one. */
export function MediaPickerDialog({
  open, onOpenChange, onSelect, title = "Choose an image", defaultCategory,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSelect: (m: MediaAssetDTO) => void;
  title?: string;
  defaultCategory?: MediaCategory;
}) {
  const [category, setCategory] = useState<string>(defaultCategory ?? "all");
  const [q, setQ] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const query = `/api/admin/website/media?${category !== "all" ? `category=${category}` : ""}${q ? `${category !== "all" ? "&" : ""}q=${encodeURIComponent(q)}` : ""}`;
  const { data, refresh, loading } = useApi<{ media: MediaAssetDTO[]; total: number }>(open ? query : null, [category, q]);
  const media = data?.media ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={q} placeholder="Search title or alt text…" className="pl-8 h-8 text-xs"
                onChange={(e) => setQ(e.target.value)} />
            </div>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="h-8 w-[190px] text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {MEDIA_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{MEDIA_CATEGORY_LABELS[c]}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button size="sm" variant="outline" onClick={() => setShowUpload((v) => !v)}>
              <ImagePlus className="w-4 h-4 mr-1.5" aria-hidden /> Upload new
            </Button>
          </div>

          {showUpload && (
            <div className="rounded-lg border p-3 bg-muted/30">
              <UploadPanel
                defaultCategory={defaultCategory ?? (category !== "all" ? (category as MediaCategory) : undefined)}
                onUploaded={(m) => { refresh(); onSelect(m); onOpenChange(false); }}
              />
            </div>
          )}

          {loading && <p className="text-xs text-muted-foreground">Loading the school's media library…</p>}
          {!loading && media.length === 0 && (
            <p className="text-xs text-muted-foreground py-6 text-center">
              No images in this category yet — upload one above.
            </p>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {media.map((m) => (
              <button
                key={m.id}
                type="button"
                className="group rounded-lg border overflow-hidden text-left hover:border-primary focus:border-primary transition-colors"
                onClick={() => { onSelect(m); onOpenChange(false); }}
                title={`${m.title}${m.altText ? ` — ${m.altText}` : ""}`}
              >
                <div className="aspect-square bg-muted relative">
                  <img src={m.urls.thumb ?? m.urls.original} alt={m.altText ?? m.title} className="w-full h-full object-cover" loading="lazy" />
                  <span className="absolute top-1 right-1 rounded-full bg-black/70 text-white w-5 h-5 hidden group-hover:grid place-items-center">
                    <Check className="w-3 h-3" aria-hidden />
                  </span>
                  {m.status === "draft" && (
                    <Badge className="absolute bottom-1 left-1 text-[9px] h-4 px-1.5" variant="secondary">Draft</Badge>
                  )}
                </div>
                <div className="p-1.5">
                  <p className="text-[11px] font-medium truncate">{m.title}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{MEDIA_CATEGORY_LABELS[m.category as MediaCategory] ?? m.category}</p>
                </div>
              </button>
            ))}
          </div>
          {media.length > 0 && (
            <p className="text-[11px] text-muted-foreground">
              {media.length} image{media.length === 1 ? "" : "s"} from your school's library — reusing an image never duplicates the file.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** A labelled form field for one media slot: thumbnail + pick/clear buttons. */
export function MediaSlotField({
  label, hint, mediaId, onChange, defaultCategory, aspect = "aspect-video",
}: {
  label: string;
  hint?: string;
  mediaId: string | null | undefined;
  onChange: (mediaId: string | null) => void;
  defaultCategory?: MediaCategory;
  aspect?: string;
}) {
  const [open, setOpen] = useState(false);
  const [info, setInfo] = useState<MediaAssetDTO | null>(null);
  const { data } = useApi<{ media: MediaAssetDTO }>(mediaId ? `/api/admin/website/media/${mediaId}` : null);
  useEffect(() => { if (data?.media) setInfo(data.media); }, [data]);
  const current = info && info.id === mediaId ? info : null;

  return (
    <div className="grid gap-1.5">
      <Label className="text-xs">{label}</Label>
      <div className="flex gap-2 items-start">
        <div className={`w-28 shrink-0 rounded-md border bg-muted overflow-hidden ${aspect}`}>
          {current
            ? <img src={current.urls.thumb ?? current.urls.original} alt={current.altText ?? current.title} className="w-full h-full object-cover" />
            : <div className="w-full h-full grid place-items-center text-muted-foreground/50"><ImagePlus className="w-5 h-5" aria-hidden /></div>}
        </div>
        <div className="grid gap-1.5 flex-1">
          {current ? (
            <p className="text-[11px] text-muted-foreground line-clamp-2">
              {current.title} · {MEDIA_CATEGORY_LABELS[current.category as MediaCategory] ?? current.category}
              {current.status === "draft" && " · draft"}
            </p>
          ) : (
            <p className="text-[11px] text-muted-foreground">{hint ?? "Optional — chosen from your school's media library."}</p>
          )}
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
              <ImagePlus className="w-4 h-4 mr-1.5" aria-hidden /> {current ? "Change image" : "Choose image"}
            </Button>
            {current && (
              <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null)}>
                <X className="w-4 h-4 mr-1.5" aria-hidden /> Remove
              </Button>
            )}
          </div>
        </div>
      </div>
      <MediaPickerDialog
        open={open}
        onOpenChange={setOpen}
        defaultCategory={defaultCategory}
        title={label}
        onSelect={(m) => onChange(m.id)}
      />
    </div>
  );
}
