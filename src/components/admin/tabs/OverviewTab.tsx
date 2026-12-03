"use client";

// Website Overview — status, readiness checklist, publish controls, audit.
import { useAdminAction, type AdminData } from "@/components/admin/shared";
import { navigate } from "@/components/app/router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Rocket, Eye, CircleCheck, CircleAlert, Pause, History, ExternalLink,
} from "lucide-react";
import { formatDate } from "@/lib/client";

export default function OverviewTab({ data, refresh }: { data: AdminData; refresh: () => void }) {
  const { run, busy } = useAdminAction(refresh);
  const status = data.profile.publicationStatus;
  const totalChecks = data.readiness.missing.length + 2; // + siteTitle + hero checks come via missing list
  const published = status === "published";
  const suspended = status === "suspended";

  return (
    <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6">
      <div className="grid gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center justify-between">
              <span className="flex items-center gap-2"><Rocket className="w-4 h-4" aria-hidden /> Publication status</span>
              <Badge variant={published ? "default" : suspended ? "destructive" : "secondary"} className={published ? "bg-emerald-600" : undefined}>
                {status.toUpperCase()}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            {suspended && (
              <Alert variant="destructive">
                <CircleAlert className="w-4 h-4" aria-hidden />
                <AlertTitle>Suspended by the platform</AlertTitle>
                <AlertDescription>
                  Publication was suspended by a PillarsConnect super administrator. Contact CREXAM support to resolve it.
                </AlertDescription>
              </Alert>
            )}
            <p className="text-sm text-muted-foreground">
              {published
                ? "Your website is publicly visible. Unpublish to hide it while you make changes."
                : suspended
                  ? "The website is hidden from the public by a platform decision."
                  : data.readiness.missing.length === 0
                    ? "Everything required is in place — you can publish at any time."
                    : `Your website is a draft. ${data.readiness.missing.length} item${data.readiness.missing.length === 1 ? "" : "s"} still need attention before publishing.`}
            </p>
            {!suspended && (
              <div className="flex flex-wrap gap-2">
                <Button
                  variant={published ? "outline" : "default"}
                  onClick={() => run(published ? "unpublish" : "publish", {}, published ? "unpublish" : "publish")}
                  disabled={busy === "publish" || busy === "unpublish"}
                >
                  {published ? <><Pause className="w-4 h-4 mr-1.5" aria-hidden /> Unpublish</> : <><Rocket className="w-4 h-4 mr-1.5" aria-hidden /> Publish website</>}
                </Button>
                <Button variant="outline" onClick={() => navigate(`/preview/${data.school.slug}`)}>
                  <Eye className="w-4 h-4 mr-1.5" aria-hidden /> Preview (draft view)
                </Button>
                {published && (
                  <Button variant="ghost" onClick={() => navigate(`/site/${data.school.slug}`)}>
                    <ExternalLink className="w-4 h-4 mr-1.5" aria-hidden /> View live site
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Readiness checklist</CardTitle></CardHeader>
          <CardContent className="grid gap-3">
            <Progress value={Math.max(0, 100 - (data.readiness.missing.length / Math.max(1, totalChecks)) * 100)} className="h-2" />
            <ul className="grid gap-2 text-sm">
              {data.readiness.missing.length === 0 && (
                <li className="flex items-center gap-2 text-emerald-700"><CircleCheck className="w-4 h-4" aria-hidden /> All mandatory website information is complete.</li>
              )}
              {data.readiness.missing.map((m) => (
                <li key={m} className="flex items-center gap-2 text-amber-700">
                  <CircleAlert className="w-4 h-4 shrink-0" aria-hidden /> {m}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card className="self-start">
        <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><History className="w-4 h-4" aria-hidden /> Website activity log</CardTitle></CardHeader>
        <CardContent className="grid gap-3 max-h-[480px] overflow-y-auto text-sm">
          {data.audit.length === 0 && <p className="text-muted-foreground italic">No website activity yet.</p>}
          {data.audit.map((a) => (
            <div key={a.id} className="border-l-2 border-muted pl-3">
              <p className="text-xs font-medium">{a.action}</p>
              {a.detail && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{a.detail}</p>}
              <p className="text-[11px] text-muted-foreground mt-1">{a.actorEmail} · {formatDate(a.createdAt)}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
