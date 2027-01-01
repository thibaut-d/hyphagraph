import { useEffect, useState } from "react";
import { Link as RouterLink, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Box,
  Button,
  Chip,
  Collapse,
  Divider,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Tooltip,
  Typography,
} from "@mui/material";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import BugReportOutlinedIcon from "@mui/icons-material/BugReportOutlined";
import MailOutlinedIcon from "@mui/icons-material/MailOutlined";

import { siteDisplayName } from "../../config/site";
import { findActiveNavItem, visibleSections } from "../../config/navigation";
import type { NavItem, NavSection } from "../../config/navigation";
import type { UICategoryOption } from "../../api/entities";
import type { UserRead } from "../../types/auth";

/** Sidebar width from the Horizon UI SideBar frame (201:2101). */
export const SIDEBAR_WIDTH = 290;

interface SidebarProps {
  user: UserRead | null;
  categories: UICategoryOption[];
  /** Called after any navigation (closes the temporary drawer). */
  onNavigate?: () => void;
  onReportBug: () => void;
  /** Reports waiting for an administrator */
  openReports?: number;
}

const ITEM_HEIGHT = 44;

function NavLinkItem({
  item,
  active,
  label,
  onNavigate,
  trailing,
  nested = false,
}: {
  item: Pick<NavItem, "path" | "icon">;
  active: boolean;
  label: string;
  onNavigate?: () => void;
  trailing?: React.ReactNode;
  nested?: boolean;
}) {
  const Icon = item.icon;
  return (
    <Box sx={{ position: "relative", display: "flex", alignItems: "center", pr: 2.5 }}>
      <ListItemButton
        component={RouterLink}
        to={item.path}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        sx={{
          minHeight: nested ? 36 : ITEM_HEIGHT,
          pl: nested ? 7.5 : 3.5,
          pr: 1,
          borderRadius: 0,
          color: active ? "text.primary" : "text.secondary",
          "&:hover": { backgroundColor: "transparent", color: "text.primary" },
          "&.Mui-focusVisible": { backgroundColor: "action.focus" },
        }}
      >
        {!nested && (
          <ListItemIcon sx={{ minWidth: 36, color: active ? "primary.main" : "inherit" }}>
            <Icon fontSize="small" />
          </ListItemIcon>
        )}
        <ListItemText
          primary={label}
          primaryTypographyProps={{
            fontSize: nested ? "0.875rem" : "1rem",
            fontWeight: active ? 700 : 500,
            noWrap: nested, lineHeight: 1.3,
          }}
        />
      </ListItemButton>
      {trailing}
      {active && !nested && (
        <Box
          aria-hidden
          sx={{
            position: "absolute",
            right: 0,
            top: 4,
            bottom: 4,
            width: 4,
            borderRadius: 25,
            bgcolor: "primary.main",
          }}
        />
      )}
    </Box>
  );
}

export function Sidebar({ user, categories, onNavigate, onReportBug, openReports = 0 }: SidebarProps) {
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const sections = visibleSections(user);
  const active = findActiveNavItem(location.pathname, sections);
  const activeCategoryId = new URLSearchParams(location.search).get("ui_category_id");

  const [categoriesOpen, setCategoriesOpen] = useState(
    () => location.pathname === "/entities" && activeCategoryId !== null,
  );
  const [collapsed, setCollapsed] = useState<Record<NavSection["id"], boolean>>({
    explore: false,
    workshop: false,
    contribute: active?.section.id !== "contribute",
    admin: false,
  });

  // Opening a page of a collapsed section (link, search, back button) reveals it.
  const activeSectionId = active?.section.id;
  useEffect(() => {
    if (activeSectionId) {
      setCollapsed((current) =>
        current[activeSectionId] ? { ...current, [activeSectionId]: false } : current,
      );
    }
  }, [activeSectionId]);

  const renderItem = (section: NavSection, item: NavItem) => {
    const isActive = active?.item === item;
    const label = t(item.labelKey, item.labelFallback);
    const hasCategories = item.showsEntityCategories && categories.length > 0;

    return (
      <Box component="li" key={item.path} sx={{ listStyle: "none" }}>
        <NavLinkItem
          item={item}
          active={isActive && !(hasCategories && activeCategoryId)}
          label={label}
          onNavigate={onNavigate}
          trailing={
            hasCategories ? (
              <Tooltip title={t("menu.entities_by_category", "Filter by category")}>
                <IconButton
                  size="small"
                  onClick={() => setCategoriesOpen((open) => !open)}
                  aria-label={t("menu.entities_by_category", "Filter by category")}
                  aria-expanded={categoriesOpen}
                  sx={{ color: "text.secondary" }}
                >
                  {categoriesOpen ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
                </IconButton>
              </Tooltip>
            ) : item.path === "/admin" && openReports > 0 ? (
              <Chip
                clickable
                component={RouterLink}
                to="/admin?tab=reports"
                onClick={onNavigate}
                size="small"
                color="warning"
                label={openReports}
                aria-label={t("bug_report.open_count", {
                  count: openReports,
                  defaultValue: "{{count}} open reports",
                })}
              />
            ) : undefined
          }
        />
        {hasCategories && (
          <Collapse in={categoriesOpen} timeout="auto" unmountOnExit>
            <List disablePadding dense>
              {categories.map((category) => {
                const categoryLabel =
                  category.label[i18n.language as "en" | "fr"] || category.label.en || category.id;
                return (
                  <Box component="li" key={category.id} sx={{ listStyle: "none" }}>
                    <NavLinkItem
                      nested
                      item={{ path: `/entities?ui_category_id=${category.id}`, icon: item.icon }}
                      active={location.pathname === "/entities" && activeCategoryId === category.id}
                      label={categoryLabel}
                      onNavigate={onNavigate}
                    />
                  </Box>
                );
              })}
            </List>
          </Collapse>
        )}
      </Box>
    );
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", bgcolor: "background.paper" }}>
      <Box sx={{ px: 4, pt: 5, pb: 4, textAlign: "center" }}>
        <Typography
          component={RouterLink}
          to="/"
          onClick={onNavigate}
          sx={{
            fontSize: 26,
            fontWeight: 700,
            lineHeight: 1,
            letterSpacing: "-0.02em",
            color: "text.primary",
            textDecoration: "none",
          }}
        >
          {siteDisplayName}
        </Typography>
      </Box>
      <Divider />

      <Box
        component="nav"
        aria-label={t("menu.navigation", "Navigation")}
        sx={{ flex: 1, overflowY: "auto", py: 2 }}
      >
        {sections.map((section) => {
          const isCollapsed = section.collapsible && collapsed[section.id];
          const sectionLabel = t(section.labelKey, section.labelFallback);
          const listId = `nav-section-${section.id}`;
          return (
            // Heading + collapsible list: the list itself only holds <li> items.
            <Box key={section.id} sx={{ mb: 1.5 }}>
                <ListSubheader
                  component="div"
                  disableSticky
                  sx={{
                    bgcolor: "transparent",
                    lineHeight: "32px",
                    pl: 3.5,
                    pr: 2.5,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: "text.secondary",
                  }}
                >
                  {section.collapsible ? (
                    <Button
                      onClick={() => setCollapsed((c) => ({ ...c, [section.id]: !c[section.id] }))}
                      aria-expanded={!isCollapsed}
                      aria-controls={listId}
                      endIcon={isCollapsed ? <ExpandMoreIcon /> : <ExpandLessIcon />}
                      sx={{
                        p: 0,
                        minWidth: 0,
                        width: "100%",
                        justifyContent: "space-between",
                        color: "inherit",
                        font: "inherit",
                        letterSpacing: "inherit",
                        textTransform: "inherit",
                        "&:hover": { backgroundColor: "transparent", color: "text.primary" },
                      }}
                    >
                      {sectionLabel}
                    </Button>
                  ) : (
                    sectionLabel
                  )}
                </ListSubheader>
              <Collapse in={!isCollapsed} timeout="auto">
                <List disablePadding id={listId}>
                  {section.items.map((item) => renderItem(section, item))}
                </List>
              </Collapse>
            </Box>
          );
        })}
      </Box>

      <Divider />
      <Box sx={{ p: 2.5 }}>
        <Button
          fullWidth
          component={RouterLink}
          to="/contact"
          onClick={onNavigate}
          startIcon={<MailOutlinedIcon />}
          sx={{ justifyContent: "flex-start", color: "text.secondary", pl: 1.5 }}
        >
          {t("contact.title", "Write to us")}
        </Button>
        <Button
          fullWidth
          onClick={onReportBug}
          startIcon={<BugReportOutlinedIcon />}
          sx={{ justifyContent: "flex-start", color: "text.secondary", pl: 1.5 }}
        >
          {t("bug_report.tooltip", "Report a problem")}
        </Button>
      </Box>
    </Box>
  );
}
