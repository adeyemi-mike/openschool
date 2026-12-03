"use client";

// Admissions tab — the school's public admission information + a note on
// how applications arrive through the website's application form.
import { useState } from "react";
import { useAdminAction, clone, type AdminData } from "@/components/admin/shared";
import { AdmissionsContentEditor, type AdmissionsDraft } from "@/components/admin/editors";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Save, Loader2, Info } from "lucide-react";

export default function AdmissionsTab({ data, refresh }: { data: AdminData; refresh: () => void }) {
  const { run, busy } = useAdminAction(refresh);
  const [draft, setDraft] = useState<AdmissionsDraft>(() => findAdmissions(data));
  const [lastData, setLastData] = useState(data);
  if (data !== lastData) {
    setLastData(data);
    setDraft(findAdmissions(data));
  }

  return (
    <div className="grid gap-6">
      <Card>
        <CardContent className="p-6 grid gap-5">
          <div className="flex items-start gap-3 rounded-lg border bg-muted/40 p-4">
            <Info className="w-4 h-4 mt-0.5 text-primary shrink-0" aria-hidden />
            <p className="text-sm text-muted-foreground">
              Everything configured here powers the public <strong>Admissions</strong> page and the questions of the
              online application form. Applications submitted by the public appear in the <strong>Enquiries</strong> tab.
            </p>
          </div>
          <AdmissionsContentEditor value={draft} onChange={setDraft} />
          <div className="border-t pt-4">
            <Button onClick={() => run("updateSection", { sectionKey: "admissions", content: draft }, "updateSection")} disabled={busy === "updateSection"}>
              {busy === "updateSection" ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden /> : <Save className="w-4 h-4 mr-1.5" aria-hidden />}
              Save admissions configuration
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function findAdmissions(data: AdminData): AdmissionsDraft {
  const s = data.sections.find((x) => x.sectionKey === "admissions");
  return clone(s?.content ?? {}) as AdmissionsDraft;
}
