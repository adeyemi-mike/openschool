"use client";

// Admissions enquiries inbox — submissions from the school's own website.
// Only this school's enquiries are ever returned by the API.
import { useAdminAction, type AdminData, type AdminEnquiry } from "@/components/admin/shared";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Inbox, User, Mail, Phone, GraduationCap, MapPin, StickyNote, Building2, Hash } from "lucide-react";
import { formatDate } from "@/lib/client";

const STATUS_STYLE: Record<string, string> = {
  new: "bg-sky-100 text-sky-800",
  reviewed: "bg-amber-100 text-amber-800",
  accepted: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800",
};

export default function EnquiriesTab({ data, refresh }: { data: AdminData; refresh: () => void }) {
  const { run, busy } = useAdminAction(refresh);
  const open = data.enquiries.filter((e) => e.status === "new");
  const others = data.enquiries.filter((e) => e.status !== "new");

  const card = (e: AdminEnquiry) => (
    <Card key={e.id}><CardContent className="p-5 grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge className={`${STATUS_STYLE[e.status]} font-medium border-0`}>{e.status.toUpperCase()}</Badge>
        <span className="text-xs text-muted-foreground flex items-center gap-1"><Hash className="w-3 h-3" aria-hidden />{e.referenceCode}</span>
        <span className="text-xs text-muted-foreground">· submitted {formatDate(e.submittedAt)}</span>
        <span className="ml-auto text-xs text-muted-foreground flex items-center gap-1"><GraduationCap className="w-3.5 h-3.5" aria-hidden />Applying for <strong className="text-foreground font-medium">{e.classApplied}</strong></span>
      </div>

      <div className="grid sm:grid-cols-2 gap-x-8 gap-y-2 text-sm">
        <p className="flex items-center gap-2"><User className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden /><strong className="font-medium">{e.studentFirstName} {e.studentLastName}</strong>
          {e.studentDob ? <span className="text-muted-foreground text-xs">born {e.studentDob}</span> : null}
        </p>
        <p className="flex items-center gap-2"><Mail className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden />{e.guardianName} ({e.guardianRelationship.toLowerCase()})</p>
        <p className="flex items-center gap-2 text-muted-foreground"><Mail className="w-4 h-4 shrink-0" aria-hidden />{e.guardianEmail}</p>
        <p className="flex items-center gap-2 text-muted-foreground"><Phone className="w-4 h-4 shrink-0" aria-hidden />{e.guardianPhone || "—"}</p>
        {e.previousSchool && <p className="flex items-center gap-2 text-muted-foreground"><Building2 className="w-4 h-4 shrink-0" aria-hidden />Previous: {e.previousSchool}</p>}
        {e.address && <p className="flex items-center gap-2 text-muted-foreground"><MapPin className="w-4 h-4 shrink-0" aria-hidden />{e.address}</p>}
      </div>

      {e.notes && (
        <p className="text-sm rounded-lg border bg-muted/40 p-3 flex gap-2"><StickyNote className="w-4 h-4 mt-0.5 text-muted-foreground shrink-0" aria-hidden />{e.notes}</p>
      )}

      <div className="flex items-center gap-2">
        <div className="flex-1" />
        <Select value={e.status} onValueChange={(v) => run("enquiryStatus", { id: e.id, status: v }, "enquiryStatus")} disabled={busy === "enquiryStatus"}>
          <SelectTrigger className="w-44" aria-label={`Status for ${e.referenceCode}`}><SelectValue /></SelectTrigger>
          <SelectContent>
            {["new", "reviewed", "accepted", "rejected"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    </CardContent></Card>
  );

  return (
    <div className="grid gap-6">
      <p className="text-sm text-muted-foreground">
        Public applications submitted through your school website arrive here. They are enquiries only —
        accepting one does not create a student account; enrolment stays a controlled administrative workflow.
      </p>

      <Tabs defaultValue="new">
        <TabsList>
          <TabsTrigger value="new" className="gap-1.5">
            <Inbox className="w-3.5 h-3.5" aria-hidden /> New ({open.length})
          </TabsTrigger>
          <TabsTrigger value="all">All ({data.enquiries.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="new" className="grid gap-4 mt-4">
          {open.length === 0 && <p className="text-sm text-muted-foreground italic">No new enquiries.</p>}
          {open.map(card)}
        </TabsContent>
        <TabsContent value="all" className="grid gap-4 mt-4">
          {others.length === 0 && open.length === 0 && <p className="text-sm text-muted-foreground italic">No enquiries yet.</p>}
          {others.map(card)}
        </TabsContent>
      </Tabs>
    </div>
  );
}
