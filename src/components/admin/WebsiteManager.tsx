"use client";

// Website Management — a module inside the existing school-admin portal.
// Navigation per the CREXAM specification: overview, setup, sections,
// branding, admissions, news, gallery, enquiries, portal links, domain, SEO,
// preview & publish.
import { useState } from "react";
import { PortalShell } from "@/components/portal/PortalShell";
import { useAdminData } from "@/components/admin/shared";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Wand2, ListOrdered, Palette, ClipboardList, Newspaper,
  Images, ImagePlus, Inbox, Link2, Globe2, Search, Rocket,
} from "lucide-react";

import OverviewTab from "@/components/admin/tabs/OverviewTab";
import SetupWizardTab from "@/components/admin/tabs/SetupWizardTab";
import SectionsTab from "@/components/admin/tabs/SectionsTab";
import BrandingTab from "@/components/admin/tabs/BrandingTab";
import AdmissionsTab from "@/components/admin/tabs/AdmissionsTab";
import NewsTab from "@/components/admin/tabs/NewsTab";
import GalleryTab from "@/components/admin/tabs/GalleryTab";
import MediaLibraryTab from "@/components/admin/tabs/MediaLibraryTab";
import EnquiriesTab from "@/components/admin/tabs/EnquiriesTab";
import DomainTab from "@/components/admin/tabs/DomainTab";
import SeoTab from "@/components/admin/tabs/SeoTab";
import PortalLinksTab from "@/components/admin/tabs/PortalLinksTab";

const TABS = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "setup", label: "Setup Wizard", icon: Wand2 },
  { key: "sections", label: "Pages & Sections", icon: ListOrdered },
  { key: "branding", label: "Branding", icon: Palette },
  { key: "admissions", label: "Admissions", icon: ClipboardList },
  { key: "news", label: "News & Announcements", icon: Newspaper },
  { key: "gallery", label: "Gallery", icon: Images },
  { key: "media", label: "Media Library", icon: ImagePlus },
  { key: "enquiries", label: "Enquiries", icon: Inbox },
  { key: "portals", label: "Portal Links", icon: Link2 },
  { key: "domain", label: "Domain", icon: Globe2 },
  { key: "seo", label: "SEO", icon: Search },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function WebsiteManager({ section }: { section: string }) {
  const [tab, setTab] = useState<TabKey>("overview");
  const admin = useAdminData();

  return (
    <PortalShell section={section} title="Website Management">
      {() => (
        <div>
          <div className="mb-6">
            <h1 className="text-2xl font-bold">Website Management</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {admin.data ? `Configure the public website of ${admin.data.school.name}.` : "Loading…"}
            </p>
          </div>

          <div role="tablist" aria-label="Website management areas" className="flex gap-1.5 overflow-x-auto pb-1 mb-6 border-b">
            {TABS.map((t) => (
              <button
                key={t.key}
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-2 text-sm rounded-t-lg whitespace-nowrap border-b-2 transition-colors",
                  tab === t.key
                    ? "border-primary text-primary font-medium"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <t.icon className="w-4 h-4" aria-hidden />
                {t.label}
                {t.key === "enquiries" && admin.data && admin.data.enquiries.filter((e) => e.status === "new").length > 0 && (
                  <span className="ml-0.5 inline-flex items-center justify-center rounded-full bg-destructive text-white text-[10px] w-4.5 h-4.5 min-w-[18px] h-[18px]">
                    {admin.data.enquiries.filter((e) => e.status === "new").length}
                  </span>
                )}
              </button>
            ))}
          </div>

          {admin.loading ? (
            <div className="grid gap-4"><Skeleton className="h-32" /><Skeleton className="h-64" /></div>
          ) : !admin.data ? (
            <p className="text-sm text-muted-foreground">Website configuration unavailable.</p>
          ) : (
            <div>
              {tab === "overview" && <OverviewTab data={admin.data} refresh={admin.refresh} />}
              {tab === "setup" && <SetupWizardTab data={admin.data} refresh={admin.refresh} onGoTab={(k) => setTab(k as TabKey)} />}
              {tab === "sections" && <SectionsTab data={admin.data} refresh={admin.refresh} />}
              {tab === "branding" && <BrandingTab data={admin.data} refresh={admin.refresh} />}
              {tab === "admissions" && <AdmissionsTab data={admin.data} refresh={admin.refresh} />}
              {tab === "news" && <NewsTab data={admin.data} refresh={admin.refresh} />}
              {tab === "gallery" && <GalleryTab data={admin.data} refresh={admin.refresh} />}
              {tab === "media" && <MediaLibraryTab />}
              {tab === "enquiries" && <EnquiriesTab data={admin.data} refresh={admin.refresh} />}
              {tab === "portals" && <PortalLinksTab data={admin.data} />}
              {tab === "domain" && <DomainTab data={admin.data} refresh={admin.refresh} />}
              {tab === "seo" && <SeoTab data={admin.data} refresh={admin.refresh} />}
            </div>
          )}
        </div>
      )}
    </PortalShell>
  );
}
