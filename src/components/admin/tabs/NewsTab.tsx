"use client";

// News & announcements manager — create, publish, unpublish and delete.
// Every record is school-scoped; cover images come from the school's own
// media library (never uploaded twice, never another school's file).
import { useState } from "react";
import { useAdminAction, type AdminData, type AdminNews } from "@/components/admin/shared";
import { MediaPickerDialog, MediaSlotField } from "@/components/admin/MediaPicker";
import type { MediaAssetDTO } from "@/lib/media";
import { useApi } from "@/lib/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Newspaper, Trash2, Loader2, ImagePlus } from "lucide-react";
import { formatDate } from "@/lib/client";

const CATEGORIES = ["Announcement", "Admissions", "Events", "Sports", "Achievement", "Campus", "Administration"];

/** Small inline preview of one media asset (fetched through the tenant API). */
function MediaCoverInfo({ mediaId }: { mediaId: string | null | undefined }) {
  const { data } = useApi<{ media: MediaAssetDTO }>(mediaId ? `/api/admin/website/media/${mediaId}` : null);
  const m = data && data.media.id === mediaId ? data.media : null;
  if (!mediaId || !m) return null;
  return (
    <div className="flex items-center gap-3">
      <img src={m.urls.thumb ?? m.urls.original} alt={m.altText ?? m.title} className="w-16 h-16 rounded-md object-cover border" loading="lazy" />
      <div className="min-w-0">
        <p className="text-xs font-medium truncate">{m.title}</p>
        <p className="text-[11px] text-muted-foreground">Cover image · {m.status}</p>
      </div>
    </div>
  );
}

function NewsCover({ n, run, busy }: { n: AdminNews; run: (a: string, p: Record<string, unknown>, l: string) => Promise<boolean>; busy: string | null }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3 border-t pt-3 grid gap-2">
      {n.mediaId ? <MediaCoverInfo mediaId={n.mediaId} /> : (
        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
          <ImagePlus className="w-3.5 h-3.5" aria-hidden /> No cover image set.
        </p>
      )}
      <div className="flex gap-2">
        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setOpen(true)}>
          <ImagePlus className="w-3.5 h-3.5 mr-1" aria-hidden /> {n.mediaId ? "Change cover" : "Add cover image"}
        </Button>
        {n.mediaId && (
          <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={busy === "newsUpdate"}
            onClick={() => run("newsUpdate", { id: n.id, mediaId: null }, "newsUpdate")}>
            Remove image
          </Button>
        )}
      </div>
      <MediaPickerDialog
        open={open}
        onOpenChange={setOpen}
        title={`Cover image for “${n.title}”`}
        defaultCategory="news"
        onSelect={(m) => run("newsUpdate", { id: n.id, mediaId: m.id }, "newsUpdate")}
      />
    </div>
  );
}

export default function NewsTab({ data, refresh }: { data: AdminData; refresh: () => void }) {
  const { run, busy } = useAdminAction(refresh);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ title: "", body: "", category: "Announcement", mediaId: null as string | null });

  async function create() {
    const ok = await run("newsCreate", draft, "newsCreate");
    if (ok) { setOpen(false); setDraft({ title: "", body: "", category: "Announcement", mediaId: null }); }
  }

  return (
    <div className="grid gap-6">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          {data.news.length} announcement{data.news.length === 1 ? "" : "s"} · published ones appear on the website's News page and homepage highlights.
        </p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="w-4 h-4 mr-1.5" aria-hidden /> New announcement</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader><DialogTitle>New announcement</DialogTitle></DialogHeader>
            <div className="grid gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="news-title">Title *</Label>
                <Input id="news-title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="news-cat">Category</Label>
                <Select value={draft.category} onValueChange={(v) => setDraft({ ...draft, category: v })}>
                  <SelectTrigger id="news-cat"><SelectValue /></SelectTrigger>
                  <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="news-body">Body *</Label>
                <Textarea id="news-body" rows={5} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
              </div>
              <MediaSlotField
                label="Cover image (from the media library)"
                hint="Optional — shown beside the announcement on the website."
                mediaId={draft.mediaId}
                onChange={(id) => setDraft({ ...draft, mediaId: id })}
                defaultCategory="news"
              />
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={create} disabled={!draft.title.trim() || !draft.body.trim() || busy === "newsCreate"}>
                  {busy === "newsCreate" && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden />} Create as draft
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {data.news.length === 0 && (
          <p className="text-sm text-muted-foreground italic">No announcements yet — create your first one.</p>
        )}
        {data.news.map((n: AdminNews) => (
          <Card key={n.id}><CardContent className="p-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Newspaper className="w-3.5 h-3.5" aria-hidden />
              <Badge variant="secondary">{n.category}</Badge>
              <span>Created {formatDate(n.createdAt)}</span>
              {n.publishedAt && <span>· Published {formatDate(n.publishedAt)}</span>}
            </div>
            <h3 className="font-semibold mt-2">{n.title}</h3>
            <p className="text-sm text-muted-foreground mt-1.5 whitespace-pre-line line-clamp-4">{n.body}</p>
            <NewsCover n={n} run={run} busy={busy} />
            <div className="flex gap-2 mt-4 border-t pt-3">
              <Button
                size="sm" variant={n.isPublished ? "outline" : "default"}
                onClick={() => run("newsUpdate", { id: n.id, isPublished: !n.isPublished }, "newsUpdate")}
                disabled={busy === "newsUpdate"}
              >
                {n.isPublished ? "Unpublish" : "Publish"}
              </Button>
              <Button
                size="sm" variant="ghost" className="text-destructive"
                onClick={() => run("newsDelete", { id: n.id }, "newsDelete")}
                disabled={busy === "newsDelete"}
              >
                <Trash2 className="w-4 h-4 mr-1.5" aria-hidden /> Delete
              </Button>
            </div>
          </CardContent></Card>
        ))}
      </div>
    </div>
  );
}
