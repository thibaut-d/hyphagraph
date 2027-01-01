import type { ComponentType } from "react";
import type { SvgIconProps } from "@mui/material";
import HomeRoundedIcon from "@mui/icons-material/HomeRounded";
import CategoryRoundedIcon from "@mui/icons-material/CategoryRounded";
import LibraryBooksRoundedIcon from "@mui/icons-material/LibraryBooksRounded";
import HubRoundedIcon from "@mui/icons-material/HubRounded";
import InsightsRoundedIcon from "@mui/icons-material/InsightsRounded";
import NoteAddRoundedIcon from "@mui/icons-material/NoteAddRounded";
import CloudDownloadRoundedIcon from "@mui/icons-material/CloudDownloadRounded";
import TravelExploreRoundedIcon from "@mui/icons-material/TravelExploreRounded";
import AutoFixHighRoundedIcon from "@mui/icons-material/AutoFixHighRounded";
import UploadFileRoundedIcon from "@mui/icons-material/UploadFileRounded";
import FileUploadRoundedIcon from "@mui/icons-material/FileUploadRounded";
import AddCircleOutlineRoundedIcon from "@mui/icons-material/AddCircleOutlineRounded";
import AddLinkRoundedIcon from "@mui/icons-material/AddLinkRounded";
import PlaylistAddRoundedIcon from "@mui/icons-material/PlaylistAddRounded";
import RateReviewRoundedIcon from "@mui/icons-material/RateReviewRounded";
import AdminPanelSettingsRoundedIcon from "@mui/icons-material/AdminPanelSettingsRounded";
import ForumRoundedIcon from "@mui/icons-material/ForumRounded";
import NewReleasesRoundedIcon from "@mui/icons-material/NewReleasesRounded";
import CalculateRoundedIcon from "@mui/icons-material/CalculateRounded";
import InfoRoundedIcon from "@mui/icons-material/InfoRounded";

import type { UserRead } from "../types/auth";

/** Who may see a navigation entry. */
export type NavAccess = "public" | "authenticated" | "superuser";

export interface NavItem {
  /** i18n key and English fallback of the label */
  labelKey: string;
  labelFallback: string;
  path: string;
  icon: ComponentType<SvgIconProps>;
  /** Entities: list the UI categories as collapsible sub-entries */
  showsEntityCategories?: boolean;
}

export interface NavSection {
  id: "explore" | "workshop" | "contribute" | "admin";
  labelKey: string;
  labelFallback: string;
  access: NavAccess;
  collapsible: boolean;
  items: NavItem[];
}

/**
 * Main navigation (sidebar on large screens, drawer below).
 * Single source for every navigation surface: see TODO-redesign.md RDS-7.
 */
export const navigationSections: NavSection[] = [
  {
    id: "explore",
    labelKey: "nav.section.explore",
    labelFallback: "Explore",
    access: "public",
    collapsible: false,
    items: [
      { labelKey: "menu.home", labelFallback: "Home", path: "/", icon: HomeRoundedIcon },
      {
        labelKey: "menu.entities",
        labelFallback: "Entities",
        path: "/entities",
        icon: CategoryRoundedIcon,
        showsEntityCategories: true,
      },
      { labelKey: "menu.sources", labelFallback: "Sources", path: "/sources", icon: LibraryBooksRoundedIcon },
      { labelKey: "nav.relations", labelFallback: "Relations", path: "/relations", icon: HubRoundedIcon },
      { labelKey: "nav.inferences", labelFallback: "Inferences", path: "/inferences", icon: InsightsRoundedIcon },
      { labelKey: "nav.about", labelFallback: "About", path: "/about", icon: InfoRoundedIcon },
    ],
  },
  {
    // Tools for a question, named by what one does there.
    id: "workshop",
    labelKey: "nav.section.workshop",
    labelFallback: "Workshop",
    access: "public",
    collapsible: false,
    items: [
      { labelKey: "nav.chat", labelFallback: "Ask with your own AI", path: "/chat", icon: ForumRoundedIcon },
      { labelKey: "nav.watch", labelFallback: "Follow what is new", path: "/watch", icon: NewReleasesRoundedIcon },
      { labelKey: "nav.meta_analysis", labelFallback: "Prepare a meta-analysis", path: "/meta-analysis", icon: CalculateRoundedIcon },
    ],
  },
  {
    id: "contribute",
    labelKey: "nav.section.contribute",
    labelFallback: "Contribute",
    access: "authenticated",
    collapsible: true,
    items: [
      { labelKey: "nav.add_source", labelFallback: "Add a source", path: "/sources/new", icon: NoteAddRoundedIcon },
      { labelKey: "nav.import_pubmed", labelFallback: "Import from PubMed", path: "/sources/import-pubmed", icon: CloudDownloadRoundedIcon },
      { labelKey: "nav.discover_sources", labelFallback: "Discover sources", path: "/sources/smart-discovery", icon: TravelExploreRoundedIcon },
      { labelKey: "nav.bulk_extraction", labelFallback: "Bulk extraction", path: "/sources/bulk-extraction", icon: AutoFixHighRoundedIcon },
      { labelKey: "nav.import_sources", labelFallback: "Import sources", path: "/sources/import", icon: UploadFileRoundedIcon },
      { labelKey: "nav.import_entities", labelFallback: "Import entities", path: "/entities/import", icon: FileUploadRoundedIcon },
      { labelKey: "nav.create_entity", labelFallback: "Create an entity", path: "/entities/new", icon: AddCircleOutlineRoundedIcon },
      { labelKey: "nav.create_relation", labelFallback: "Create a relation", path: "/relations/new", icon: AddLinkRoundedIcon },
      { labelKey: "nav.batch_relations", labelFallback: "Relations in bulk", path: "/relations/batch", icon: PlaylistAddRoundedIcon },
    ],
  },
  {
    id: "admin",
    labelKey: "nav.section.admin",
    labelFallback: "Administration",
    access: "superuser",
    collapsible: false,
    items: [
      { labelKey: "menu.review_queue", labelFallback: "Review queue", path: "/review-queue", icon: RateReviewRoundedIcon },
      { labelKey: "nav.admin", labelFallback: "Administration", path: "/admin", icon: AdminPanelSettingsRoundedIcon },
    ],
  },
];

/**
 * Pages reached outside the sidebar (navbar search, profile menu) that still
 * need a breadcrumb label.
 */
export const secondaryPages: Array<Pick<NavItem, "labelKey" | "labelFallback" | "path">> = [
  { labelKey: "menu.search", labelFallback: "Search", path: "/search" },
  { labelKey: "menu.account", labelFallback: "My account", path: "/account" },
  { labelKey: "nav.profile", labelFallback: "Profile", path: "/profile" },
  { labelKey: "nav.settings", labelFallback: "Settings", path: "/settings" },
  { labelKey: "nav.change_password", labelFallback: "Change password", path: "/change-password" },
];

export function canAccess(access: NavAccess, user: UserRead | null): boolean {
  if (access === "public") return true;
  if (access === "authenticated") return user !== null;
  return Boolean(user?.is_superuser);
}

export function visibleSections(user: UserRead | null): NavSection[] {
  return navigationSections.filter((section) => canAccess(section.access, user));
}

function matchesPath(pathname: string, path: string): boolean {
  if (path === "/") return pathname === "/";
  return pathname === path || pathname.startsWith(`${path}/`);
}

/**
 * The single active entry: the longest path that matches, so that
 * `/sources/new` selects "Add a source" and not "Sources" as well.
 */
export function findActiveNavItem(
  pathname: string,
  sections: NavSection[],
): { section: NavSection; item: NavItem } | null {
  let best: { section: NavSection; item: NavItem } | null = null;
  for (const section of sections) {
    for (const item of section.items) {
      if (matchesPath(pathname, item.path) && (!best || item.path.length > best.item.path.length)) {
        best = { section, item };
      }
    }
  }
  return best;
}

export function findSecondaryPage(pathname: string) {
  return secondaryPages.find((page) => matchesPath(pathname, page.path)) ?? null;
}
