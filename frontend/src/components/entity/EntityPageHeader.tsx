import type { ReactNode } from "react";
import { Link as RouterLink, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Box, Breadcrumbs, Button, Link, Tab, Tabs, Typography } from "@mui/material";
import Back from "@mui/icons-material/ArrowBackRounded";

import { PageHeader } from "../ui";
import { topicReturn } from "../research/topicNavigation";

export type EntityTab = "overview" | "synthesis" | "disagreements" | "evidence";

interface Crumb {
  label: ReactNode;
  to?: string;
}

interface EntityPageHeaderProps {
  /** Slug or id used in entity URLs. */
  entityRef: string;
  entityLabel: string;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** Crumbs after "Entities / <entity>". */
  extraCrumbs?: Crumb[];
  /** Highlighted tab; none when the page is deeper (claim evidence). */
  activeTab?: EntityTab;
  /** Long titles such as claim statements. */
  longTitle?: boolean;
}

/**
 * Header shared by every page about one entity: in-page breadcrumb, title,
 * actions and tabs to move between overview, synthesis, disagreements and
 * evidence. Tabs are links, so each view keeps its own URL.
 */
export function EntityPageHeader({
  entityRef,
  entityLabel,
  title,
  subtitle,
  actions,
  extraCrumbs = [],
  activeTab,
  longTitle = false,
}: EntityPageHeaderProps) {
  const { t } = useTranslation();
  const location = useLocation();
  const base = `/entities/${entityRef}`;
  const returnToTopic = topicReturn(location.state, entityRef);
  const crumbs: Crumb[] = [
    { label: t("menu.entities", "Entities"), to: "/entities" },
    { label: entityLabel, to: extraCrumbs.length > 0 || activeTab !== "overview" ? base : undefined },
    ...extraCrumbs,
  ];

  const tabs: Array<{ value: EntityTab; label: string; to: string }> = [
    { value: "overview", label: t("entity.tab_overview", "Overview"), to: base },
    { value: "synthesis", label: t("entity.synthesis", "Synthesis"), to: `${base}/synthesis` },
    { value: "disagreements", label: t("entity.disagreements", "Disagreements"), to: `${base}/disagreements` },
    { value: "evidence", label: t("entity.tab_evidence", "Evidence"), to: `${base}/evidence` },
  ];

  return (
    <Box>
      {returnToTopic && (
        <Button component={RouterLink} to={returnToTopic} startIcon={<Back />} sx={{ mb: 1 }}>
          {t("workGraph.back", "Back to exploration")}
        </Button>
      )}
      <PageHeader
        overline={
          <Breadcrumbs aria-label={t("entity.breadcrumb", "Entity breadcrumb")} sx={{ fontSize: "0.875rem" }}>
            {crumbs.map((crumb, index) =>
              crumb.to ? (
                <Link
                  key={index}
                  component={RouterLink}
                  to={crumb.to}
                  state={crumb.to === base && returnToTopic ? location.state : undefined}
                  underline="hover"
                  color="inherit"
                >
                  {crumb.label}
                </Link>
              ) : (
                <Typography key={index} fontSize="inherit" color="text.primary">
                  {crumb.label}
                </Typography>
              ),
            )}
          </Breadcrumbs>
        }
        title={title}
        longTitle={longTitle}
        subtitle={subtitle}
        actions={actions}
      />
      <Tabs
        value={activeTab ?? false}
        variant="scrollable"
        allowScrollButtonsMobile
        aria-label={t("entity.tabs_label", "Entity views")}
        sx={{ mt: -1, borderBottom: 1, borderColor: "divider" }}
      >
        {tabs.map((tab) => (
          <Tab
            key={tab.value}
            value={tab.value}
            label={tab.label}
            component={RouterLink}
            to={tab.to}
            state={location.state}
          />
        ))}
      </Tabs>
    </Box>
  );
}
