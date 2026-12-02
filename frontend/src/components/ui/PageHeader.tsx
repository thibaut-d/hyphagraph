import type { ReactNode } from "react";
import { Box, Stack, Typography } from "@mui/material";

interface PageHeaderProps {
  title: ReactNode;
  /** Small text under the title (slug, type, short description). */
  subtitle?: ReactNode;
  /** Content before the title, such as an in-page breadcrumb. */
  overline?: ReactNode;
  /** Buttons aligned right on wide screens, stacked below on phones. */
  actions?: ReactNode;
  /** Long titles (article titles, claim statements): smaller type. */
  longTitle?: boolean;
}

/**
 * Page title block (Horizon UI "Main Dashboard" title: Display Small, navy).
 * Renders the page's single `h1`.
 */
export function PageHeader({ title, subtitle, overline, actions, longTitle = false }: PageHeaderProps) {
  return (
    <Stack
      direction={{ xs: "column", md: "row" }}
      useFlexGap
      flexWrap="wrap"
      columnGap={3}
      rowGap={2}
      justifyContent="space-between"
      alignItems={{ xs: "stretch", md: "flex-end" }}
      sx={{ mb: { xs: 2, md: 3 } }}
    >
      {/* The title keeps room for itself; actions wrap below when they do not fit. */}
      <Box sx={{ minWidth: 0, flex: { md: "1 1 320px" } }}>
        {overline && <Box sx={{ mb: 0.5, color: "text.secondary" }}>{overline}</Box>}
        <Typography
          variant="h3"
          component="h1"
          sx={{
            fontSize: longTitle
              ? { xs: "1.375rem", sm: "1.625rem", md: "1.875rem" }
              : { xs: "1.625rem", sm: "2.125rem" },
            lineHeight: longTitle ? 1.25 : undefined,
            overflowWrap: "anywhere",
          }}
        >
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" component="div" sx={{ mt: 0.5 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {actions && (
        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          flexWrap="wrap"
          sx={{ rowGap: 1, flex: { md: "0 1 auto" }, justifyContent: { xs: "flex-start", md: "flex-end" } }}
        >
          {actions}
        </Stack>
      )}
    </Stack>
  );
}
