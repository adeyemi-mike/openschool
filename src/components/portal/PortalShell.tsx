"use client";

// Shared portal shell — the protected area behind the CREXAM login.
// The route section is matched against the SESSION role: a visitor cannot
// open another role's dashboard by editing the URL, and every dashboard's
// data comes from /api/portal/me scoped by the session's school.
import type { ReactNode } from "react";
import { useEffect } from "react";
import { navigate } from "@/components/app/router";
import { useSession, type SessionUser } from "@/components/app/session";
import { Button } from "@/components/ui/button";
import { School2, LogOut, ShieldAlert } from "lucide-react";

const SECTION_ROLES: Record<string, SessionUser["role"]> = {
  student: "STUDENT",
  parent: "PARENT",
  teacher: "TEACHER",
  admin: "SCHOOL_ADMIN",
  website: "SCHOOL_ADMIN",
  super: "SUPER_ADMIN",
};

export function PortalShell({
  section,
  title,
  children,
}: {
  section: string;
  title: string;
  children: (user: SessionUser) => ReactNode;
}) {
  const { user, loading, logout } = useSession();

  useEffect(() => {
    if (!loading && !user) navigate("/login");
  }, [loading, user]);

  if (loading) {
    return <div className="min-h-screen grid place-items-center text-sm text-muted-foreground">Loading portal…</div>;
  }
  if (!user) return null;

  const requiredRole = SECTION_ROLES[section];
  const denied = requiredRole !== user.role;

  return (
    <div className="min-h-screen flex flex-col bg-muted/30">
      <header className="border-b bg-background sticky top-0 z-40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button className="grid place-items-center w-9 h-9 rounded-lg bg-primary text-primary-foreground shrink-0" onClick={() => navigate("/")} aria-label="CREXAM home">
              <School2 className="w-5 h-5" aria-hidden />
            </button>
            <div className="min-w-0">
              <p className="font-semibold leading-tight truncate">{title}</p>
              <p className="text-xs text-muted-foreground truncate">
                {user.schoolName ?? "PillarsConnect Platform"} · {user.email}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline text-xs text-muted-foreground">{user.fullName}</span>
            <Button variant="ghost" size="sm" onClick={async () => { await logout(); navigate("/"); }}>
              <LogOut className="w-4 h-4 mr-1.5" aria-hidden /> Sign out
            </Button>
          </div>
        </div>
      </header>

      {denied ? (
        <main className="flex-1 grid place-items-center px-4">
          <div className="text-center max-w-md">
            <span className="mx-auto mb-4 grid place-items-center w-12 h-12 rounded-full bg-destructive/10 text-destructive">
              <ShieldAlert className="w-6 h-6" aria-hidden />
            </span>
            <h1 className="text-xl font-semibold">Access denied</h1>
            <p className="text-sm text-muted-foreground mt-2">
              This area is for {requiredRole.replace("_", " ").toLowerCase()}s. Your account
              ({user.role.replace("_", " ").toLowerCase()}) does not have access to it.
            </p>
            <Button className="mt-5" onClick={() => navigate("/")} variant="outline">Back to CREXAM</Button>
          </div>
        </main>
      ) : (
        <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-8">{children(user)}</main>
      )}
    </div>
  );
}
