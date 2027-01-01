import { useMemo, useState, useEffect, useCallback } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Box, Drawer } from "@mui/material";
import { useTranslation } from "react-i18next";

import { Sidebar, SIDEBAR_WIDTH } from "./layout/Sidebar";
import { NotebookContext, createNotebook } from "./notebook/notebook";
import { Navbar } from "./layout/Navbar";
import { MobileSearchDialog } from "./layout/MobileSearchDialog";
import { BugReportDialog } from "./BugReportDialog";
import { ReportContext } from "./report/reportContext";
import { OpenReportsContext, useOpenReports } from "./report/openReports";
import type { ReportOrigin, ReportSubject } from "../api/bugReport";
import { ReadingNotice } from "./research/ReadingNotice";
import { useAuthContext } from "../auth/AuthContext";
import { usePageErrorHandler } from "../hooks/usePageErrorHandler";
import { getEntityFilterOptions } from "../api/entities";
import { siteDisplayName } from "../config/site";
import type { UICategoryOption } from "../api/entities";

/**
 * Application shell (Horizon UI layout): fixed sidebar from `lg`, temporary
 * drawer below, sticky navbar and fluid content on the page background.
 */
export function Layout() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const physician = location.pathname === "/" && params.get("mode") === "physician"
    && !params.has("prepare") && !params.has("review");
  const noticeInReader = physician && (params.has("published") || !!params.get("topic"));
  const { t } = useTranslation();
  const { user, loading } = useAuthContext();
  const notebook = useMemo(() => loading ? null : createNotebook(user?.id ?? null), [loading, user?.id]);
  const handlePageError = usePageErrorHandler();

  const openReports = useOpenReports(!!user?.is_superuser, location.pathname);

  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [bugReportOpen, setBugReportOpen] = useState(false);
  const [reportSubject, setReportSubject] = useState<ReportSubject>();
  const [reportOrigin, setReportOrigin] = useState<ReportOrigin>("reader");
  const [categories, setCategories] = useState<UICategoryOption[]>([]);

  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const openBugReport = useCallback(() => {
    setMenuOpen(false);
    setReportSubject(undefined);
    setReportOrigin("reader");
    setBugReportOpen(true);
  }, []);
  const reportContent = useCallback((subject: ReportSubject, origin: ReportOrigin = "reader") => {
    setReportSubject(subject);
    setReportOrigin(origin);
    setBugReportOpen(true);
  }, []);

  useEffect(() => {
    document.title = siteDisplayName;
  }, []);

  useEffect(() => {
    getEntityFilterOptions()
      .then((options) => {
        if (options.ui_categories) {
          setCategories(options.ui_categories);
        }
      })
      .catch((error) => {
        handlePageError(error, "Failed to fetch UI categories");
      });
  }, [handlePageError]);

  useEffect(() => {
    setSearchOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  const sidebar = (
    <Sidebar
      user={user}
      categories={categories}
      onNavigate={closeMenu}
      onReportBug={openBugReport}
      openReports={openReports.count}
    />
  );

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      {/* First tab stop: jump past the navigation to the page content. */}
      <Box
        component="a"
        href="#main-content"
        sx={(theme) => ({
          position: "absolute",
          left: 16,
          top: -100,
          zIndex: theme.zIndex.tooltip,
          px: 2,
          minHeight: 44,
          display: "inline-flex",
          alignItems: "center",
          borderRadius: 2,
          bgcolor: "primary.main",
          color: "primary.contrastText",
          fontWeight: 700,
          textDecoration: "none",
          "&:focus": { top: 16 },
        })}
      >
        {t("nav.skip_to_content", "Skip to content")}
      </Box>
      {/* Large screens: fixed sidebar */}
      <Box
        sx={{
          display: { xs: "none", lg: "block" },
          position: "fixed",
          inset: "0 auto 0 0",
          width: SIDEBAR_WIDTH,
          zIndex: (theme) => theme.zIndex.drawer,
          borderRight: 1,
          borderColor: "divider",
        }}
      >
        {sidebar}
      </Box>

      {/* Below lg: the same sidebar in a temporary drawer */}
      <Drawer
        open={menuOpen}
        onClose={closeMenu}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: "block", lg: "none" },
          "& .MuiDrawer-paper": { width: SIDEBAR_WIDTH, maxWidth: "85vw" },
        }}
      >
        {sidebar}
      </Drawer>

      <Box sx={{ ml: { lg: `${SIDEBAR_WIDTH}px` }, px: { lg: 4 }, minWidth: 0 }}>
        <NotebookContext.Provider value={notebook}>
        <Navbar
          user={user}
          onOpenMenu={() => setMenuOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
        />
        <Box
          component="main"
          id="main-content"
          tabIndex={-1}
          sx={{
            outline: "none",
            px: { xs: 2, sm: 3, lg: 0 },
            pt: { xs: 1, md: 2 },
            pb: { xs: 4, md: 6 },
            maxWidth: 1440,
          }}
        >
          {!noticeInReader && <ReadingNotice example={physician} />}
          <ReportContext.Provider value={reportContent}>
            <OpenReportsContext.Provider value={openReports.refresh}>
              <Outlet />
            </OpenReportsContext.Provider>
          </ReportContext.Provider>
        </Box>
        </NotebookContext.Provider>
      </Box>

      <MobileSearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
      <BugReportDialog
        open={bugReportOpen}
        subject={reportSubject}
        origin={reportOrigin}
        onClose={() => setBugReportOpen(false)}
      />
    </Box>
  );
}
