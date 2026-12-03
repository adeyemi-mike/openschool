"use client";

// Super-admin console extension — website oversight only: publication status,
// domain approval, suspension and incomplete onboarding. No access to
// private student or parent records.
import { useCallback, useEffect, useState } from "react";
import { apiGet, apiPost, formatDate } from "@/lib/client";
import { PortalShell } from "@/components/portal/PortalShell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { navigate } from "@/components/app/router";
import { useToast } from "@/hooks/use-toast";
import { ShieldCheck, Globe2, PauseCircle, PlayCircle, History } from "lucide-react";

type SuperSchool = {
  id: string; slug: string; name: string; type: string;
  websiteStatus: string; onboardingStep: number; primaryColor: string;
  domains: { id: string; domain: string; isVerified: boolean; isActive: boolean; verificationToken: string }[];
  studentCount: number; userCount: number; enquiryCount: number;
};

type SuperData = {
  schools: SuperSchool[];
  audit: { id: string; action: string; detail: string | null; actorEmail: string | null; schoolId: string | null; createdAt: string }[];
};

const STATUS_STYLE: Record<string, string> = {
  published: "bg-emerald-100 text-emerald-800",
  draft: "bg-amber-100 text-amber-800",
  suspended: "bg-red-100 text-red-800",
  none: "bg-muted text-muted-foreground",
};

export default function SuperPortal({ section }: { section: string }) {
  return (
    <PortalShell section={section} title="Platform Super-Admin Console">
      {() => <SuperBody />}
    </PortalShell>
  );
}

function SuperBody() {
  const [data, setData] = useState<SuperData | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const { toast } = useToast();

  const load = useCallback(() => {
    apiGet<SuperData>("/api/super").then(setData).catch(() => setData(null));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function act(action: string, payload: Record<string, unknown>) {
    setBusy(action);
    try {
      await apiPost("/api/super", { action, payload });
      load();
      toast({ title: "Done", description: action.replace(/([A-Z])/g, " $1").toLowerCase() });
    } catch (e) {
      toast({ title: "Failed", description: e instanceof Error ? e.message : "", variant: "destructive" });
    } finally {
      setBusy(null);
    }
  }

  if (!data) return <div className="grid gap-4"><Skeleton className="h-32" /><Skeleton className="h-64" /></div>;

  const platformTotals = data.schools.reduce(
    (acc, s) => ({
      published: acc.published + (s.websiteStatus === "published" ? 1 : 0),
      drafts: acc.drafts + (s.websiteStatus === "draft" ? 1 : 0),
      suspended: acc.suspended + (s.websiteStatus === "suspended" ? 1 : 0),
    }),
    { published: 0, drafts: 0, suspended: 0 }
  );

  return (
    <div className="grid gap-6">
      <div className="grid sm:grid-cols-4 gap-4">
        {[
          { label: "Customer schools", value: data.schools.length },
          { label: "Published websites", value: platformTotals.published },
          { label: "Draft websites", value: platformTotals.drafts },
          { label: "Suspended", value: platformTotals.suspended },
        ].map((c) => (
          <Card key={c.label}><CardContent className="p-5">
            <p className="text-xs text-muted-foreground">{c.label}</p>
            <p className="font-semibold text-2xl mt-1">{c.value}</p>
          </CardContent></Card>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>School</TableHead>
                <TableHead>Website status</TableHead>
                <TableHead className="w-40">Onboarding</TableHead>
                <TableHead>Domain</TableHead>
                <TableHead className="text-right">Oversight actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.schools.map((s) => {
                const active = s.domains.find((d) => d.isActive);
                const pending = s.domains.filter((d) => !d.isVerified);
                const verifiedNotActive = s.domains.filter((d) => d.isVerified && !d.isActive);
                return (
                  <TableRow key={s.id}>
                    <TableCell>
                      <button className="font-medium flex items-center gap-2 text-left" onClick={() => navigate(`/site/${s.slug}`)}>
                        <span className="w-3 h-3 rounded-full inline-block" style={{ background: s.primaryColor }} aria-hidden />
                        {s.name}
                      </button>
                      <p className="text-[11px] text-muted-foreground">{s.type} · {s.studentCount} students · {s.enquiryCount} enquiries</p>
                    </TableCell>
                    <TableCell>
                      <Badge className={`${STATUS_STYLE[s.websiteStatus]} border-0`}>{s.websiteStatus.toUpperCase()}</Badge>
                    </TableCell>
                    <TableCell>
                      <Progress value={(s.onboardingStep / 9) * 100} className="h-1.5" />
                      <p className="text-[11px] text-muted-foreground mt-1">{s.onboardingStep}/9 steps</p>
                    </TableCell>
                    <TableCell className="text-sm">
                      {active ? (
                        <p className="flex items-center gap-1.5"><Globe2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden /><code className="text-xs">{active.domain}</code></p>
                      ) : (
                        <p className="text-xs text-muted-foreground">slug fallback only</p>
                      )}
                      {pending.map((d) => (
                        <div key={d.id} className="mt-1.5 flex items-center gap-1.5 text-xs">
                          <Badge variant="outline">pending</Badge>
                          <code>{d.domain}</code>
                          <button className="underline underline-offset-4 text-primary"
                            onClick={() => act("approveDomain", { schoolId: s.id, domainId: d.id })}
                            disabled={busy === "approveDomain"}>
                            approve
                          </button>
                        </div>
                      ))}
                      {verifiedNotActive.map((d) => (
                        <div key={d.id} className="mt-1.5 flex items-center gap-1.5 text-xs">
                          <Badge variant="secondary">verified</Badge>
                          <code>{d.domain}</code>
                          <button className="underline underline-offset-4 text-primary"
                            onClick={() => act("activateDomain", { schoolId: s.id, domainId: d.id })}
                            disabled={busy === "activateDomain"}>
                            activate
                          </button>
                        </div>
                      ))}
                    </TableCell>
                    <TableCell className="text-right">
                      {s.websiteStatus === "suspended" ? (
                        <Button size="sm" variant="outline" onClick={() => act("restoreWebsite", { schoolId: s.id })} disabled={busy === "restoreWebsite"}>
                          <PlayCircle className="w-3.5 h-3.5 mr-1.5" aria-hidden /> Restore
                        </Button>
                      ) : s.websiteStatus === "published" ? (
                        <Button size="sm" variant="outline" className="text-destructive" onClick={() => act("suspendWebsite", { schoolId: s.id })} disabled={busy === "suspendWebsite"}>
                          <PauseCircle className="w-3.5 h-3.5 mr-1.5" aria-hidden /> Suspend
                        </Button>
                      ) : (
                        <Button size="sm" variant="ghost" disabled>
                          <ShieldCheck className="w-3.5 h-3.5 mr-1.5" aria-hidden /> No action (draft)
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5">
          <h2 className="font-semibold text-sm flex items-center gap-2 mb-3"><History className="w-4 h-4" aria-hidden /> Platform audit trail</h2>
          <div className="grid gap-2 text-sm max-h-72 overflow-y-auto">
            {data.audit.map((a) => (
              <div key={a.id} className="flex items-center gap-3 text-xs">
                <code className="text-[11px] font-medium min-w-40">{a.action}</code>
                <span className="text-muted-foreground truncate">{a.detail}</span>
                <span className="text-muted-foreground ml-auto shrink-0">{a.actorEmail} · {formatDate(a.createdAt)}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
