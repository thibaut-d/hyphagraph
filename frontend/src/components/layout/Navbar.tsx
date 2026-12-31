import { Link as RouterLink, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Box,
  Breadcrumbs,
  Button,
  IconButton,
  Link,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import LoginRoundedIcon from "@mui/icons-material/LoginRounded";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";

import { Notebook } from "../notebook/NotebookMenu";
import { GlobalSearch } from "../GlobalSearch";
import { ProfileMenu } from "../ProfileMenu";
import { LanguageSwitch } from "./LanguageSwitch";
import { useColorMode } from "../../theme";
import { findActiveNavItem, findSecondaryPage, visibleSections } from "../../config/navigation";
import type { UserRead } from "../../types/auth";
import { floatingShadow } from "../../theme/tokens";

/** Hidden on screen, still read by screen readers (px strings: in `sx`, 1 means 100%). */
const visuallyHidden = {
  position: "absolute",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
  border: 0,
  padding: 0,
  margin: "-1px",
} as const;

interface NavbarProps {
  pageSearch?: React.ReactNode;
  user: UserRead | null;
  onOpenMenu: () => void;
  onOpenSearch: () => void;
}

/**
 * Top bar of the content area: breadcrumb on the left, a floating pill with
 * search, colour mode, language and account on the right (Horizon UI navbar).
 * The page title itself stays in the page (its heading), not here.
 */
export function Navbar({ user, onOpenMenu, onOpenSearch, pageSearch }: NavbarProps) {
  const location = useLocation();
  const { t } = useTranslation();
  const { mode, toggleColorMode } = useColorMode();
  const isPhone = useMediaQuery(useTheme().breakpoints.down("sm"));

  const active = findActiveNavItem(location.pathname, visibleSections(user));
  const secondary = active ? null : findSecondaryPage(location.pathname);
  const crumbs: Array<{ label: string; to?: string }> = [];
  if (active) {
    crumbs.push({ label: t(active.section.labelKey, active.section.labelFallback) });
    const home = location.pathname === "/" ? new URLSearchParams(location.search) : null;
    if (home?.has("prepare") && !home.get("review")) {
      crumbs.push({ label: t("journeys.prepare", "Prepare") });
    } else if (home?.has("review")) {
      crumbs.push({ label: t("journeys.review", "Review") });
    } else if (home && ["topic", "area", "goal", "facet", "catalog"].some((key) => home.get(key))) {
      if (home.get("mode") === "physician") {
        crumbs.push({ label: t("journeys.physician", "Physician") });
      } else {
        crumbs.push({ label: t("journeys.research", "Researcher") });
        if (home.get("topic") && home.get("work") === "1") crumbs.push({ label: t("workGraph.title", "My graph") });
      }
    } else {
      crumbs.push({ label: t(active.item.labelKey, active.item.labelFallback), to: active.item.path });
    }
  } else if (secondary) {
    crumbs.push({ label: t(secondary.labelKey, secondary.labelFallback), to: secondary.path });
  }
  // Phones: the page carries its own title and in-page breadcrumb, and the
  // navbar pill needs the width (44px touch targets), so the breadcrumb is
  // kept for screen readers only.
  const shownCrumbs = crumbs;

  const themeLabel =
    mode === "light"
      ? t("nav.dark_mode", "Switch to dark mode")
      : t("nav.light_mode", "Switch to light mode");

  return (
    <Box
      component="header"
      sx={(theme) => ({
        position: "sticky",
        top: 0,
        zIndex: theme.zIndex.appBar,
        display: "flex",
        alignItems: "center",
        gap: pageSearch ? { xs: 0.5, sm: 2 } : { xs: 0, sm: 2 },
        px: { xs: 1, sm: 3, lg: 0 },
        [theme.breakpoints.down(360)]: { gap: 0, px: 1 },
        py: { xs: 1.5, md: 2 },
        backgroundColor: alpha(theme.palette.background.default, 0.72),
        backdropFilter: "blur(16px)",
      })}
    >
      <Tooltip title={t("nav.open_menu", "Open menu")}>
        <IconButton
          onClick={onOpenMenu}
          aria-label={t("nav.open_menu", "Open menu")}
          sx={{ display: { xs: "inline-flex", lg: "none" }, color: "text.primary" }}
        >
          <MenuRoundedIcon />
        </IconButton>
      </Tooltip>

      {pageSearch ? <Box sx={{ flex: 1, minWidth: 0 }}>{pageSearch}</Box> : <Breadcrumbs
        aria-label={t("nav.breadcrumb", "Breadcrumb")}
        sx={{
          flex: 1,
          minWidth: 0,
          fontSize: "0.875rem",
          color: "text.secondary",
          ...(isPhone ? visuallyHidden : {}),
        }}
      >
        {shownCrumbs.map((crumb, index) =>
          crumb.to && index < shownCrumbs.length - 1 ? (
            <Link key={crumb.label} component={RouterLink} to={crumb.to} underline="hover" color="inherit">
              {crumb.label}
            </Link>
          ) : (
            <Typography
              key={crumb.label}
              component="span"
              fontSize="inherit"
              noWrap
              color={index === shownCrumbs.length - 1 ? "text.primary" : "inherit"}
              fontWeight={index === shownCrumbs.length - 1 ? 700 : 500}
            >
              {crumb.label}
            </Typography>
          ),
        )}
      </Breadcrumbs>}
      {!pageSearch && isPhone && <Box sx={{ flex: 1 }} />}

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: { xs: 0, sm: 1 },
          p: { xs: 0.5, sm: 1 },
          borderRadius: 30,
          bgcolor: "background.paper",
          boxShadow: mode === "light" ? floatingShadow : "none",
          flexShrink: 0,
        }}
      >
        {!pageSearch && <Box sx={{ display: { xs: "none", md: "block" } }}>
          <GlobalSearch />
        </Box>}
        {!pageSearch && <Tooltip title={t("common.search", "Search")}>
          <IconButton
            onClick={onOpenSearch}
            aria-label={t("common.search", "Search")}
            size="small"
            sx={{ display: { xs: "inline-flex", md: "none" }, color: "text.secondary" }}
          >
            <SearchRoundedIcon />
          </IconButton>
        </Tooltip>}

        <Notebook key={user?.id ?? "guest"} />
        <Tooltip title={themeLabel}>
          <IconButton onClick={toggleColorMode} aria-label={themeLabel} size="small" sx={{ color: "text.secondary" }}>
            {mode === "light" ? <DarkModeOutlinedIcon fontSize="small" /> : <LightModeOutlinedIcon fontSize="small" />}
          </IconButton>
        </Tooltip>

        <Box sx={{ color: "text.secondary", "@media (max-width: 370px)": {"& .MuiButton-startIcon":{display:"none"}, "& button":{minWidth:36}} }}>
          <LanguageSwitch />
        </Box>

        {user ? (
          <ProfileMenu size={36} />
        ) : pageSearch && isPhone ? (
          <Tooltip title={t("auth.login", "Login")}>
            <IconButton component={RouterLink} to="/account" color="primary" aria-label={t("auth.login", "Login")}>
              <LoginRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        ) : (
          <Button component={RouterLink} to="/account" variant="contained" size="small" sx={{ borderRadius: 30 }}>
            {t("auth.login", "Login")}
          </Button>
        )}
      </Box>
    </Box>
  );
}
