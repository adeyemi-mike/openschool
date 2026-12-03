"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { apiGet, apiPost } from "@/lib/client";

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  role: "SUPER_ADMIN" | "SCHOOL_ADMIN" | "TEACHER" | "PARENT" | "STUDENT";
  schoolId: string | null;
  schoolName: string | null;
  schoolSlug: string | null;
};

type SessionCtx = {
  user: SessionUser | null;
  loading: boolean;
  refresh: () => void;
  login: (email: string, password: string, schoolSlug?: string) => Promise<SessionUser>;
  logout: () => Promise<void>;
};

const Ctx = createContext<SessionCtx>({
  user: null,
  loading: true,
  refresh: () => {},
  login: async () => { throw new Error("no provider"); },
  logout: async () => {},
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    apiGet<{ user: SessionUser | null }>("/api/auth/session")
      .then((d) => { if (live) { setUser(d.user); setLoading(false); } })
      .catch(() => { if (live) { setUser(null); setLoading(false); } });
    return () => { live = false; };
  }, [tick]);

  const login = useCallback(async (email: string, password: string, schoolSlug?: string) => {
    const d = await apiPost<{ user: SessionUser }>("/api/auth/login", { email, password, schoolSlug });
    setUser(d.user);
    setTick((t) => t + 1);
    return d.user;
  }, []);

  const logout = useCallback(async () => {
    await apiPost("/api/auth/logout", {});
    setUser(null);
    setTick((t) => t + 1);
  }, []);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  return (
    <Ctx.Provider value={{ user, loading, login, logout, refresh }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSession() {
  return useContext(Ctx);
}
