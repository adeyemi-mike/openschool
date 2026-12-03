"use client";

// Student, Parent and Teacher dashboards. All data arrives scoped to the
// session's school; parents only ever see the children linked to their
// own account.
import { useApi } from "@/lib/client";
import { navigate, Link } from "@/components/app/router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  GraduationCap, Users, ClipboardCheck, BookOpen, Megaphone, FileBarChart,
  LayoutTemplate, Eye, ArrowRight, CalendarDays, CheckCircle2,
} from "lucide-react";
import { formatDate } from "@/lib/client";

// ---------------------------------------------------------------- Student ---
type StudentData = {
  role: string; fullName: string; email: string; schoolName: string | null;
  student: {
    fullName: string; admissionNumber: string; class: string;
    results: { subject: string; term: string; score: number; grade: string }[];
  } | null;
  announcements: { id: string; title: string; body: string; publishedAt: string | null }[];
};

export function StudentDashboard() {
  const { data, loading } = useApi<StudentData>("/api/portal/me");

  if (loading) return <div className="grid gap-4"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>;
  if (!data) return <p className="text-sm text-muted-foreground">Portal data unavailable.</p>;
  const s = data.student;

  const avg = s && s.results.length > 0
    ? Math.round((s.results.reduce((a, r) => a + r.score, 0) / s.results.length) * 10) / 10
    : null;

  return (
    <div className="grid gap-6">
      <div className="grid sm:grid-cols-3 gap-4">
        {[
          { label: "Class", value: s?.class ?? "—", icon: BookOpen },
          { label: "Admission number", value: s?.admissionNumber ?? "—", icon: ClipboardCheck },
          { label: "Average score", value: avg !== null ? `${avg}%` : "No results yet", icon: FileBarChart },
        ].map((c) => (
          <Card key={c.label}><CardContent className="p-5 flex items-center gap-4">
            <span className="grid place-items-center w-10 h-10 rounded-lg bg-primary/10 text-primary shrink-0"><c.icon className="w-5 h-5" aria-hidden /></span>
            <div><p className="text-xs text-muted-foreground">{c.label}</p><p className="font-semibold">{c.value}</p></div>
          </CardContent></Card>
        ))}
      </div>

      <div className="grid lg:grid-cols-[2fr_1fr] gap-6">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><FileBarChart className="w-4 h-4" aria-hidden /> Results — latest term</CardTitle></CardHeader>
          <CardContent>
            {s && s.results.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Subject</TableHead><TableHead>Score</TableHead><TableHead className="w-32">Performance</TableHead><TableHead>Grade</TableHead></TableRow></TableHeader>
                <TableBody>
                  {s.results.map((r) => (
                    <TableRow key={r.subject}>
                      <TableCell className="font-medium">{r.subject}</TableCell>
                      <TableCell>{r.score}%</TableCell>
                      <TableCell><Progress value={r.score} className="h-2" /></TableCell>
                      <TableCell><Badge variant="secondary">{r.grade}</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="text-sm text-muted-foreground italic py-6 text-center">No results have been published yet for this term.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Megaphone className="w-4 h-4" aria-hidden /> School announcements</CardTitle></CardHeader>
          <CardContent className="grid gap-4 max-h-96 overflow-y-auto">
            {data.announcements.length === 0 && <p className="text-sm text-muted-foreground italic">No announcements.</p>}
            {data.announcements.map((a) => (
              <div key={a.id} className="border-l-2 pl-3" style={{ borderColor: "var(--tw-border, #e4e4e7)" }}>
                <p className="text-sm font-medium">{a.title}</p>
                <p className="text-xs text-muted-foreground mt-1 line-clamp-3">{a.body}</p>
                <p className="text-[11px] text-muted-foreground mt-1">{formatDate(a.publishedAt)}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------- Parent ---
type ParentData = {
  role: string; fullName: string; schoolName: string | null;
  children: {
    fullName: string; admissionNumber: string; class: string;
    results: { subject: string; term: string; score: number; grade: string }[];
  }[];
  announcements: { id: string; title: string; body: string; publishedAt: string | null }[];
};

export function ParentDashboard() {
  const { data, loading } = useApi<ParentData>("/api/portal/me");
  if (loading) return <div className="grid gap-4"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>;
  if (!data) return <p className="text-sm text-muted-foreground">Portal data unavailable.</p>;

  return (
    <div className="grid gap-6">
      <p className="text-sm text-muted-foreground">
        Showing only the children linked to your account at {data.schoolName}.
      </p>
      <div className="grid lg:grid-cols-2 gap-6">
        {data.children.map((child) => {
          const avg = child.results.length > 0 ? Math.round(child.results.reduce((a, r) => a + r.score, 0) / child.results.length * 10) / 10 : null;
          return (
            <Card key={child.admissionNumber}>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center justify-between">
                  <span className="flex items-center gap-2"><GraduationCap className="w-4 h-4 text-primary" aria-hidden /> {child.fullName}</span>
                  <Badge variant="secondary">{child.class}</Badge>
                </CardTitle>
                <p className="text-xs text-muted-foreground">Admission No. {child.admissionNumber}</p>
              </CardHeader>
              <CardContent>
                {child.results.length > 0 ? (
                  <Table>
                    <TableHeader><TableRow><TableHead>Subject</TableHead><TableHead>Score</TableHead><TableHead>Grade</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {child.results.map((r) => (
                        <TableRow key={r.subject}>
                          <TableCell className="font-medium">{r.subject}</TableCell>
                          <TableCell>{r.score}%</TableCell>
                          <TableCell><Badge variant="secondary">{r.grade}</Badge></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <p className="text-sm text-muted-foreground italic">No published results yet.</p>
                )}
                <p className="text-xs text-muted-foreground mt-3">
                  {avg !== null ? `Average: ${avg}% across ${child.results.length} subjects.` : ""}
                </p>
              </CardContent>
            </Card>
          );
        })}
        {data.children.length === 0 && (
          <Card><CardContent className="p-6 text-sm text-muted-foreground">No children are linked to your account. Contact your school's administrator.</CardContent></Card>
        )}
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Megaphone className="w-4 h-4" aria-hidden /> Announcements</CardTitle></CardHeader>
        <CardContent className="grid gap-4 max-h-72 overflow-y-auto">
          {data.announcements.length === 0 && <p className="text-sm text-muted-foreground italic">No announcements.</p>}
          {data.announcements.map((a) => (
            <div key={a.id}>
              <p className="text-sm font-medium">{a.title}</p>
              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{a.body}</p>
              <p className="text-[11px] text-muted-foreground mt-1">{formatDate(a.publishedAt)}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------- Teacher ---
type TeacherData = {
  role: string; fullName: string; schoolName: string | null;
  classes: { id: string; name: string; level: string; studentCount: number; students: { id: string; fullName: string; admissionNumber: string }[] }[];
  announcements: { id: string; title: string; body: string; isPublished: boolean; publishedAt: string | null }[];
};

export function TeacherDashboard() {
  const { data, loading } = useApi<TeacherData>("/api/portal/me");
  if (loading) return <div className="grid gap-4"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>;
  if (!data) return <p className="text-sm text-muted-foreground">Portal data unavailable.</p>;

  return (
    <div className="grid gap-6">
      <div className="grid sm:grid-cols-3 gap-4">
        <Card><CardContent className="p-5 flex items-center gap-4">
          <span className="grid place-items-center w-10 h-10 rounded-lg bg-primary/10 text-primary"><BookOpen className="w-5 h-5" aria-hidden /></span>
          <div><p className="text-xs text-muted-foreground">Classes</p><p className="font-semibold">{data.classes.length}</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-5 flex items-center gap-4">
          <span className="grid place-items-center w-10 h-10 rounded-lg bg-primary/10 text-primary"><Users className="w-5 h-5" aria-hidden /></span>
          <div><p className="text-xs text-muted-foreground">Students</p><p className="font-semibold">{data.classes.reduce((a, c) => a + c.studentCount, 0)}</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-5 flex items-center gap-4">
          <span className="grid place-items-center w-10 h-10 rounded-lg bg-primary/10 text-primary"><CalendarDays className="w-5 h-5" aria-hidden /></span>
          <div><p className="text-xs text-muted-foreground">Active announcements</p><p className="font-semibold">{data.announcements.filter((a) => a.isPublished).length}</p></div>
        </CardContent></Card>
      </div>

      <div className="grid lg:grid-cols-[2fr_1fr] gap-6">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Classes &amp; students</CardTitle></CardHeader>
          <CardContent className="grid gap-4">
            {data.classes.map((c) => (
              <details key={c.id} className="border rounded-lg p-4">
                <summary className="flex items-center justify-between cursor-pointer text-sm font-medium">
                  <span className="flex items-center gap-2"><Users className="w-4 h-4 text-primary" aria-hidden /> {c.name} <Badge variant="secondary" className="text-[10px]">{c.level.toUpperCase()}</Badge></span>
                  <span className="text-xs text-muted-foreground">{c.studentCount} students</span>
                </summary>
                <ul className="mt-3 grid gap-1.5 text-sm">
                  {c.students.map((st) => (
                    <li key={st.id} className="flex items-center gap-3 pl-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-muted-foreground/60" aria-hidden />
                      <span className="font-medium">{st.fullName}</span>
                      <span className="text-xs text-muted-foreground">{st.admissionNumber}</span>
                    </li>
                  ))}
                  {c.students.length === 0 && <li className="text-sm text-muted-foreground italic">No students enrolled.</li>}
                </ul>
              </details>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Megaphone className="w-4 h-4" aria-hidden /> Announcements</CardTitle></CardHeader>
          <CardContent className="grid gap-4 max-h-96 overflow-y-auto">
            {data.announcements.length === 0 && <p className="text-sm text-muted-foreground italic">None yet.</p>}
            {data.announcements.map((a) => (
              <div key={a.id}>
                <p className="text-sm font-medium flex items-center gap-2">
                  {a.title}
                  {!a.isPublished && <Badge variant="outline" className="text-[10px]">Draft</Badge>}
                </p>
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{a.body}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// Shared entry point cards (used by the admin portal)
export function PortalEntryCards({ slug }: { slug: string | null }) {
  return (
    <Card>
      <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="font-medium flex items-center gap-2"><Eye className="w-4 h-4 text-primary" aria-hidden /> Your school's public website</p>
          <p className="text-sm text-muted-foreground mt-1">
            {slug ? `The live website your community sees: #/site/${slug}` : "Website address will appear once configured."}
          </p>
        </div>
        <div className="flex gap-2">
          {slug && (
            <Button variant="outline" onClick={() => navigate(`/site/${slug}`)}>Visit website</Button>
          )}
          <Button onClick={() => navigate("/portal/website")}>
            <LayoutTemplate className="w-4 h-4 mr-1.5" aria-hidden /> Website Management <ArrowRight className="w-3.5 h-3.5 ml-1.5" aria-hidden />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
