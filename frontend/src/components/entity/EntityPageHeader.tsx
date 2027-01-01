import type { ReactNode } from "react";
import { Link as RouterLink, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Box, Breadcrumbs, Button, Link, Tab, Tabs, Typography } from "@mui/material";
import Back from "@mui/icons-material/ArrowBackRounded";

import { PageHeader } from "../ui";
import { topicReturn } from "../research/topicNavigation";
import { claimPath } from "../../utils/claimPresentation";

export type EntityTab = "overview" | "synthesis" | "disagreements" | "evidence";
/** Views of one result; its synthesis and disagreements are on the calculation page. */
type ClaimTab = "calculation" | "evidence";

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
  activeTab?: EntityTab | ClaimTab;
  /** Set on the pages of one result: the tabs then stay on that result. */
  claimId?: string;
  /** Long titles such as claim statements. */
  longTitle?: boolean;
}

/**
 * Header shared by every page about one entity: in-page breadcrumb, title,
 * actions and tabs. Tabs are links to the views of what the title names: the
 * entity, or one result about it. The breadcrumb leads back to the entity.
 */
export function EntityPageHeader({
  entityRef,
  entityLabel,
  title,
  subtitle,
  actions,
  extraCrumbs = [],
  activeTab,
  claimId,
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

  // "Resume" on a result steps back one page: that only holds before changing tab.
  const tabState = claimId ? { ...location.state, fromResearchClaim: undefined } : location.state;
  const claimBase = claimId && claimPath(entityRef, claimId);
  const tabs: Array<{ value: EntityTab | ClaimTab; label: string; to: string }> = claimBase ? [
    { value: "calculation", label: t("research.calculation", "Calculation and limitations"), to: claimBase },
    { value: "evidence", label: t("entity.tab_evidence", "Evidence"), to: `${claimBase}/evidence` },
  ] : [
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
        aria-label={claimId ? t("claim.tabs_label", "Result views") : t("entity.tabs_label", "Entity views")}
        sx={{ mt: -1, borderBottom: 1, borderColor: "divider" }}
      >
        {tabs.map((tab) => (
          <Tab
            key={tab.value}
            value={tab.value}
            label={tab.label}
            component={RouterLink}
            to={tab.to}
            state={tabState}
          />
        ))}
      </Tabs>
    </Box>
  );
}
