"use client";

// Domain settings — request a custom domain, follow verification (DNS TXT),
// activate only verified domains, and fall back to the safe school slug.
// One domain can map to exactly one school (enforced server-side).
import { useState } from "react";
import { useAdminAction, type AdminData } from "@/components/admin/shared";
import { apiPost } from "@/lib/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Globe2, CheckCircle2, ShieldCheck, Loader2, Trash2, Info, Copy } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatDate } from "@/lib/client";

export default function DomainTab({ data, refresh }: { data: AdminData; refresh: () => void }) {
  const { run, busy } = useAdminAction(refresh);
  const { toast } = useToast();
  const [domain, setDomain] = useState("");
  const [lastToken, setLastToken] = useState<string | null>(null);

  async function addDomain() {
    // capture the token for instructions; server validates the format
    setLastToken(`creexam-verify-…`);
    const res = await apiPost<{ verificationToken: string }>("/api/admin/website", { action: "domainAdd", payload: { domain } }).catch((e: Error) => {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
      return null;
    });
    if (res) {
      setLastToken(res.verificationToken);
      setDomain("");
      refresh();
      toast({ title: "Domain requested", description: "Add the DNS TXT record below, then verify." });
    }
  }

  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).then(() => toast({ title: "Copied", description: text }));
  };

  return (
    <div className="grid lg:grid-cols-[1fr_320px] gap-6">
      <div className="grid gap-6">
        <Card>
          <CardContent className="p-6 grid gap-4">
            <div>
              <h3 className="font-semibold flex items-center gap-2"><Globe2 className="w-4 h-4 text-primary" aria-hidden /> Add a custom domain</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Request the domain your school owns. Activation is possible only after verification and approval.
              </p>
            </div>
            <div className="flex gap-2">
              <Input placeholder="school.edu.ng" value={domain} onChange={(e) => setDomain(e.target.value.toLowerCase())} aria-label="Custom domain" />
              <Button onClick={addDomain} disabled={!domain.trim() || busy === "domainAdd"}>
                {busy === "domainAdd" && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden />} Request
              </Button>
            </div>

            {lastToken && (
              <Alert>
                <Info className="w-4 h-4" aria-hidden />
                <AlertTitle>Verify ownership</AlertTitle>
                <AlertDescription className="text-xs">
                  <p>Add this DNS TXT record with your registrar:</p>
                  <code className="block mt-1.5 bg-muted rounded px-2 py-1.5 text-[11px] break-all">creexam-verify = {lastToken}</code>
                  <p className="mt-2">
                    In production an Edge Function performs the real DNS lookup; this reference marks the domain verified when you confirm the record is placed.
                  </p>
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 grid gap-4">
            <h3 className="font-semibold">Your domains</h3>
            {data.domains.length === 0 && (
              <p className="text-sm text-muted-foreground italic">No custom domains yet — your website is reachable on your CREXAM school URL.</p>
            )}
            <div className="grid gap-3">
              {data.domains.map((d) => (
                <div key={d.id} className="rounded-lg border p-4 grid gap-3">
                  <div className="flex items-center flex-wrap gap-2">
                    <code className="text-sm font-medium">{d.domain}</code>
                    {d.isVerified ? (
                      <Badge className="bg-emerald-100 text-emerald-800 border-0"><CheckCircle2 className="w-3 h-3 mr-1" aria-hidden />Verified</Badge>
                    ) : (
                      <Badge variant="outline">Pending verification</Badge>
                    )}
                    {d.isActive && <Badge className="bg-emerald-600 border-0 text-white">Active</Badge>}
                    <span className="text-[11px] text-muted-foreground ml-auto">requested {formatDate(d.requestedAt)}</span>
                  </div>

                  {!d.isVerified && (
                    <div className="text-xs text-muted-foreground rounded-md bg-muted/50 p-3">
                      TXT record: <code className="font-mono">{d.verificationToken}</code>
                      <button className="ml-2 underline underline-offset-4" onClick={() => copy(d.verificationToken)}>copy</button>
                      <p className="mt-1 text-[11px]">Platform approval of verified domains is performed by a PillarsConnect super administrator.</p>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {!d.isVerified && (
                      <Button size="sm" variant="outline" onClick={() => { run("domainVerify", { id: d.id }, "domainVerify"); setLastToken(null); }} disabled={busy === "domainVerify"}>
                        <ShieldCheck className="w-3.5 h-3.5 mr-1.5" aria-hidden /> Verify record placed
                      </Button>
                    )}
                    {d.isVerified && !d.isActive && (
                      <Button size="sm" onClick={() => run("domainActivate", { id: d.id }, "domainActivate")} disabled={busy === "domainActivate"}>
                        Activate for website
                      </Button>
                    )}
                    {d.isActive && (
                      <Button size="sm" variant="outline" onClick={() => run("domainDeactivate", { id: d.id }, "domainDeactivate")} disabled={busy === "domainDeactivate"}>
                        Deactivate
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => run("domainRemove", { id: d.id }, "domainRemove")} disabled={busy === "domainRemove"}>
                      <Trash2 className="w-3.5 h-3.5 mr-1.5" aria-hidden /> Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="self-start">
        <CardContent className="p-5 grid gap-3 text-sm">
          <h3 className="font-semibold">Always-available address</h3>
          <code className="rounded-md bg-muted px-2 py-1.5 text-xs break-all">creexam.app/site/{data.school.slug}</code>
          <p className="text-xs text-muted-foreground">
            The school-slug fallback is permanent. Only verified &amp; active custom domains are used for resolution —
            an unverified or inactive domain can never serve your website.
          </p>
          <Alert className="mt-2">
            <Info className="w-4 h-4" aria-hidden />
            <AlertTitle>Production note</AlertTitle>
            <AlertDescription className="text-xs">
              Domain activation additionally requires DNS pointing to the platform and a Vercel domain assignment —
              performed by the platform team, never by school administrators.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </div>
  );
}
