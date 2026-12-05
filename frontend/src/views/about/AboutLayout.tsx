import { Box, Button, Tab, Tabs, ToggleButton, ToggleButtonGroup } from "@mui/material";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import { useTranslation } from "react-i18next";
import { Link as RouterLink, Outlet, useLocation } from "react-router-dom";

import { siteDisplayName } from "../../config/site";
import { ABOUT_GROUPS, ABOUT_PAGES, aboutPath, pagesOf } from "./aboutPages";

/** Shared frame of the "About" section: chapter switch, page tabs, the page, a link to the next page. */
export function AboutLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const path = pathname.replace(/\/+$/, "") || "/about";
  const page = ABOUT_PAGES.find((p) => aboutPath(p) === path) ?? ABOUT_PAGES[0];
  const chapter = pagesOf(page.group);
  const index = chapter.indexOf(page);
  const next = chapter[index + 1];
  const label = (key: string, fallback: string) => t(key, { defaultValue: fallback, site: siteDisplayName });

  return (
    <Box sx={{ maxWidth: 1180, mx: "auto" }}>
      <ToggleButtonGroup
        value={page.group}
        exclusive
        size="small"
        aria-label={t("about.groups_label", "Chapters")}
        sx={{ mb: 1.5, flexWrap: "wrap" }}
      >
        {ABOUT_GROUPS.map((group) => (
          <ToggleButton
            key={group.id}
            value={group.id}
            component={RouterLink}
            to={aboutPath(pagesOf(group.id)[0])}
            sx={{ px: 2, fontWeight: 700, textTransform: "none" }}
          >
            {label(group.labelKey, group.labelFallback)}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Tabs
        value={index}
        variant="scrollable"
        scrollButtons="auto"
        aria-label={t("about.toc_label", "About pages")}
        sx={{ mb: 3, borderBottom: 1, borderColor: "divider" }}
      >
        {chapter.map((p) => (
          <Tab key={p.slug} label={label(p.labelKey, p.labelFallback)} component={RouterLink} to={aboutPath(p)} />
        ))}
      </Tabs>
      <Outlet />
      {next && (
        <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 6 }}>
          <Button
            component={RouterLink}
            to={aboutPath(next)}
            variant="contained"
            size="large"
            endIcon={<ArrowForwardRoundedIcon />}
          >
            {t("about.next", {
              defaultValue: "Next: {{title}}",
              title: label(next.labelKey, next.labelFallback),
            })}
          </Button>
        </Box>
      )}
    </Box>
  );
}
