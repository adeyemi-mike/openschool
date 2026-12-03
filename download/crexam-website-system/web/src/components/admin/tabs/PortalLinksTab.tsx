"use client";

// Portal links — the website's connection to the real CREXAM portals.
// Read-only by design: portal destinations are the genuine application routes.
import type { AdminData } from "@/components/admin/shared";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GraduationCap, Users, BookOpen, ShieldCheck, ClipboardCheck, Link2 } from "lucide-react";

export default function PortalLinksTab({ data }: { data: AdminData }) {
  const slug = data.school.slug;
  const portals = [
    { icon: GraduationCap, label: "Student Portal", desc: "Results, examinations and announcements" },
    { icon: Users, label: "Parent Portal", desc: "Only the children linked to the parent's account" },
    { icon: BookOpen, label: "Teacher / Staff Portal", desc: "Classes, registers and announcements" },
    { icon: ShieldCheck, label: "Administrator Portal", desc: "School administration and this website manager" },
    { icon: ClipboardCheck, label: "Examinations & Results", desc: "The protected CREXAM examination and results routes" },
  ];

  return (
    <div className="grid gap-6">
      <p className="text-sm text-muted-foreground">
        Every visitor of {data.school.name}'s website reaches these destinations from the website header and footer.
        They open the genuine CREXAM authentication flow — accounts are verified against this school before the
        portal opens, and each user then lands in the dashboard of their own role.
      </p>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {portals.map((p) => (
          <Card key={p.label}>
            <CardContent className="p-5">
              <span className="grid place-items-center w-10 h-10 rounded-lg bg-primary/10 text-primary mb-3"><p.icon className="w-5 h-5" aria-hidden /></span>
              <h3 className="font-medium text-sm">{p.label}</h3>
              <p className="text-sm text-muted-foreground mt-1.5">{p.desc}</p>
              <p className="text-[11px] text-muted-foreground mt-3 font-mono break-all">#/login/{slug}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardContent className="p-5 flex gap-3">
          <Link2 className="w-4 h-4 mt-0.5 text-primary shrink-0" aria-hidden />
          <p className="text-sm text-muted-foreground">
            Portal destinations are wired to the application's real routes and cannot be redirected to external
            URLs. <Badge variant="secondary" className="ml-1">One authentication system</Badge>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
