"use client";

// Hash router for the single-route SPA. Hash routes keep every journey on "/"
// while the public website, portals and admin module act as separate views.
import { useEffect, useState, createContext, useContext, type ReactNode } from "react";

export type Route =
  | { view: "home" }
  | { view: "login"; schoolSlug?: string }
  | { view: "site"; slug: string; page: string; preview?: boolean }
  | { view: "apply"; slug: string }
  | { view: "portal"; section: string }; // student | parent | teacher | admin | super | website

export function parseHash(hash: string): Route {
  const clean = hash.replace(/^#\/?/, "");
  const parts = clean.split("/").filter(Boolean);
  if (parts.length === 0) return { view: "home" };
  switch (parts[0]) {
    case "login":
      return { view: "login", schoolSlug: parts[1] };
    case "site":
      if (parts[1]) return { view: "site", slug: parts[1], page: parts[2] ?? "home" };
      return { view: "home" };
    case "preview":
      if (parts[1]) return { view: "site", slug: parts[1], page: parts[2] ?? "home", preview: true };
      return { view: "home" };
    case "apply":
      if (parts[1]) return { view: "apply", slug: parts[1] };
      return { view: "home" };
    case "portal":
      if (parts[1]) return { view: "portal", section: parts[1] };
      return { view: "home" };
    default:
      return { view: "home" };
  }
}

export function navigate(path: string) {
  const target = path.startsWith("#") ? path : `#${path.startsWith("/") ? path : `/${path}`}`;
  if (typeof window !== "undefined") {
    if (window.location.hash === target) {
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    } else {
      window.location.hash = target;
    }
  }
}

export function hrefFor(path: string): string {
  return path.startsWith("#") ? path : `#${path.startsWith("/") ? path : `/${path}`}`;
}

const RouteContext = createContext<Route>({ view: "home" });

export function HashRouterProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<Route>(() => (typeof window === "undefined" ? { view: "home" } : parseHash(window.location.hash)));

  useEffect(() => {
    const onHash = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onHash);
    if (!window.location.hash) window.location.replace("#/");
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  return <RouteContext.Provider value={route}>{children}</RouteContext.Provider>;
}

export function useRoute() {
  return useContext(RouteContext);
}

export function Link({
  to,
  children,
  className,
  ...rest
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  return (
    <a href={hrefFor(to)} className={className} {...rest}>
      {children}
    </a>
  );
}
