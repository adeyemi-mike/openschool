"use client";

// School Administrator dashboard — the existing CREXAM admin area extended
// with a Website Management entry (a module, not a second dashboard).
import { useApi } from "@/lib/client";
import { navigate } from "@/components/app/router";
import { useSession } from "@/components/app/session";
import { PortalShell } from "@/components/portal/PortalShell";
import { PortalEntryCards } from "@/components/portal/Dashboards";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { History, LayoutTemplate, Inbox, Users, BookOpen, GraduationCap } from "lucide-react";
import { formatDate } from "@/lib/client";

type AdminData = {
  role: string; fullName: string; schoolName: string | null;
  stats: { studentCount: number; teacherCount: number; classCount: number; newEnquiries: number };
  websiteStatus: { publicationStatus: string; onboardingStep: number } | null;
  audit: { id: string; action: string; detail: string | null; actorEmail: string | null; createdAt: string }[];
};

const STATUS_VARIANT: Record<string, string> = {
  published: "bg-emerald-100 text-emerald-800",
  draft: "bg-amber-100 text-amber-800",
  suspended: "bg-red-100 text-red-800",
  none: "bg-muted text-muted-foreground",
};

export default function AdminPortal({ section }: { section: string }) {
  return (
    <PortalShell section={section} title="School Administration">
      {() => <AdminBody />}
    </PortalShell>
  );
}

function AdminBody() {
  const { data, loading } = useApi<AdminData>("/api/portal/me");
  const { user } = useSession();
  if (loading) return <div className="grid gap-4"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>;
  if (!data) return <p className="text-sm text-muted-foreground">Portal data unavailable.</p>;

  return (
    <div className="grid gap-6">
      <div className="grid sm:grid-cols-4 gap-4">
        {[
          { label: "Students", value: data.stats.studentCount, icon: GraduationCap },
          { label: "Teachers", value: data.stats.teacherCount, icon: Users },
          { label: "Classes", value: data.stats.classCount, icon: BookOpen },
          { label: "New enquiries", value: data.stats.newEnquiries, icon: Inbox },
        ].map((c) => (
          <Card key={c.label}><CardContent className="p-5 flex items-center gap-4">
            <span className="grid place-items-center w-10 h-10 rounded-lg bg-primary/10 text-primary shrink-0"><c.icon className="w-5 h-5" aria-hidden /></span>
            <div><p className="text-xs text-muted-foreground">{c.label}</p><p className="font-semibold text-lg">{c.value}</p></div>
          </CardContent></Card>
        ))}
      </div>

      <div className="grid lg:grid-cols-[2fr_1fr] gap-6">
        <div className="grid gap-6">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base flex items-center justify-between">
              <span className="flex items-center gap-2"><LayoutTemplate className="w-4 h-4" aria-hidden /> Public website</span>
              <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_VARIANT[data.websiteStatus?.publicationStatus ?? "none"]}`}>
                {(data.websiteStatus?.publicationStatus ?? "none").toUpperCase()}
              </span>
            </CardTitle></CardHeader>
            <CardContent className="grid gap-3">
              <p className="text-sm text-muted-foreground">
                {data.websiteStatus?.publicationStatus === "published"
                  ? "Your website is live for the public."
                  : data.websiteStatus?.publicationStatus === "suspended"
                    ? "Publication is suspended by the platform. Contact PillarsConnect support."
                    : `Your website is a draft — onboarding step ${data.websiteStatus?.onboardingStep ?? 0} of 9.`}
              </p>
              <div className="flex flex-wrap gap-2">
                <button className="text-sm font-medium underline underline-offset-4 text-primary" onClick={() => navigate("/portal/website")}>
                  Open Website Management
                </button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Inbox className="w-4 h-4" aria-hidden /> Admissions enquiries</CardTitle></CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                You have {data.stats.newEnquiries} new enquiry{data.stats.newEnquiries === 1 ? "" : "s"} awaiting review.
              </p>
              <div className="mt-3 flex gap-2">
                <button className="text-sm font-medium underline underline-offset-4 text-primary" onClick={() => navigate("/portal/website")}>
                  Review in the enquiries inbox
                </button>
              </div>
            </CardContent>
          </Card>

          <PortalEntryCards slug={user?.schoolSlug ?? null} />
        </div>

        <Card className="self-start">
          <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><History className="w-4 h-4" aria-hidden /> Recent activity</CardTitle></CardHeader>
          <CardContent className="grid gap-3 max-h-96 overflow-y-auto text-sm">
            {data.audit.length === 0 && <p className="text-muted-foreground italic">No activity yet.</p>}
            {data.audit.map((a) => (
              <div key={a.id} className="border-l-2 border-muted pl-3">
                <p className="font-medium text-xs">{a.action}</p>
                {a.detail && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{a.detail}</p>}
                <p className="text-[11px] text-muted-foreground mt-1">{a.actorEmail} · {formatDate(a.createdAt)}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
