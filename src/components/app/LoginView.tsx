"use client";

// The genuine CREXAM authentication entry point. The role is resolved from
// the account itself; entering from a school website carries tenant context
// that is verified server-side (membership is checked, never assumed).
import { useState } from "react";
import { useSession } from "@/components/app/session";
import { navigate, useRoute } from "@/components/app/router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { School2, LogIn, AlertCircle, ArrowLeft } from "lucide-react";

const ROLE_HOME: Record<string, string> = {
  SUPER_ADMIN: "/portal/super",
  SCHOOL_ADMIN: "/portal/admin",
  TEACHER: "/portal/teacher",
  PARENT: "/portal/parent",
  STUDENT: "/portal/student",
};

export default function LoginView() {
  const route = useRoute();
  const schoolSlug = route.view === "login" ? route.schoolSlug : undefined;
  const { login } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const user = await login(email, password, schoolSlug);
      navigate(ROLE_HOME[user.role] ?? "/portal/student");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-muted/40">
      <header className="border-b bg-background">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between">
          <button className="flex items-center gap-2.5 font-semibold" onClick={() => navigate("/")}>
            <span className="grid place-items-center w-9 h-9 rounded-lg bg-primary text-primary-foreground">
              <School2 className="w-5 h-5" aria-hidden />
            </span>
            CREXAM
          </button>
          <Button variant="ghost" size="sm" onClick={() => history.back()}>
            <ArrowLeft className="w-4 h-4 mr-1.5" aria-hidden /> Back
          </Button>
        </div>
      </header>

      <main className="flex-1 grid place-items-center px-4 py-10">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="grid place-items-center w-12 h-12 rounded-xl bg-primary/10 text-primary mx-auto mb-2">
              <LogIn className="w-6 h-6" aria-hidden />
            </div>
            <CardTitle className="text-center">CREXAM Portal Login</CardTitle>
            <CardDescription className="text-center">
              {schoolSlug
                ? `Signing in through this school's website — your account must belong to this school.`
                : "Use the account issued to you by your school."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="grid gap-4" noValidate>
              <div className="grid gap-1.5">
                <Label htmlFor="login-email">Email address</Label>
                <Input
                  id="login-email" type="email" autoComplete="username" required
                  value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@school.edu" disabled={busy}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="login-password">Password</Label>
                <Input
                  id="login-password" type="password" autoComplete="current-password" required
                  value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••" disabled={busy}
                />
              </div>
              {error && (
                <p role="alert" className="text-sm text-destructive flex items-start gap-1.5">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden /> {error}
                </p>
              )}
              <Button type="submit" disabled={busy || !email || !password}>
                {busy ? "Signing in…" : "Sign in"}
              </Button>
              <p className="text-xs text-muted-foreground text-center">
                Forgotten your password? Contact your school administrator to reset it.
              </p>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
