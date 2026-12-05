import { Box, Button, Tab, Tabs } from "@mui/material";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import { useTranslation } from "react-i18next";
import { Link as RouterLink, Outlet, useLocation } from "react-router-dom";

import { siteDisplayName } from "../../config/site";
import { ABOUT_PAGES, aboutPath } from "./aboutPages";

/** Shared frame of the "About" section: page tabs, the page, a link to the next page. */
export function AboutLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const current = pathname.replace(/\/+$/, "") || "/about";
  const index = Math.max(
    0,
    ABOUT_PAGES.findIndex((page) => aboutPath(page) === current),
  );
  const next = ABOUT_PAGES[index + 1];
  const label = (key: string, fallback: string) => t(key, { defaultValue: fallback, site: siteDisplayName });

  return (
    <Box sx={{ maxWidth: 1180, mx: "auto" }}>
      {ABOUT_PAGES.length > 1 && (
        <Tabs
          value={index}
          variant="scrollable"
          scrollButtons="auto"
          aria-label={t("about.toc_label", "About pages")}
          sx={{ mb: 3, borderBottom: 1, borderColor: "divider" }}
        >
          {ABOUT_PAGES.map((page) => (
            <Tab
              key={page.slug}
              label={label(page.labelKey, page.labelFallback)}
              component={RouterLink}
              to={aboutPath(page)}
            />
          ))}
        </Tabs>
      )}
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
