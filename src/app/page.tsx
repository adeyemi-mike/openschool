"use client";

// CREXAM — single-route application shell.
// All journeys (platform home, tenant websites, portal dashboards, website
// management, super-admin oversight) render through the hash router on "/".
import { HashRouterProvider, useRoute } from "@/components/app/router";
import { SessionProvider } from "@/components/app/session";
import PlatformHome from "@/components/app/PlatformHome";
import LoginView from "@/components/app/LoginView";
import SchoolSiteView from "@/components/site/SchoolSiteView";
import AdmissionsApply from "@/components/site/AdmissionsApply";
import { StudentDashboard, ParentDashboard, TeacherDashboard } from "@/components/portal/Dashboards";
import AdminPortal from "@/components/portal/AdminPortal";
import SuperPortal from "@/components/portal/SuperPortal";
import WebsiteManager from "@/components/admin/WebsiteManager";
import { PortalShell } from "@/components/portal/PortalShell";

function Router() {
  const route = useRoute();

  switch (route.view) {
    case "login":
      return <LoginView />;
    case "site":
      return <SchoolSiteView slug={route.slug} page={route.page} preview={route.preview} />;
    case "apply":
      return <AdmissionsApply slug={route.slug} />;
    case "portal":
      switch (route.section) {
        case "student":
          return <PortalShell section="student" title="Student Portal">{() => <StudentDashboard />}</PortalShell>;
        case "parent":
          return <PortalShell section="parent" title="Parent Portal">{() => <ParentDashboard />}</PortalShell>;
        case "teacher":
          return <PortalShell section="teacher" title="Teacher / Staff Portal">{() => <TeacherDashboard />}</PortalShell>;
        case "admin":
          return <AdminPortal section="admin" />;
        case "website":
          return <WebsiteManager section="website" />;
        case "super":
          return <SuperPortal section="super" />;
        default:
          return <PlatformHome />;
      }
    default:
      return <PlatformHome />;
  }
}

export default function App() {
  return (
    <SessionProvider>
      <HashRouterProvider>
        <Router />
      </HashRouterProvider>
    </SessionProvider>
  );
}
