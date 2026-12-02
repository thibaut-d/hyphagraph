import type { ReactNode } from "react";
import { Box, Card, Stack, Typography } from "@mui/material";

export interface SectionCardProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  /** Controls on the right of the title (menu, filters, actions). */
  actions?: ReactNode;
  children: ReactNode;
  /** Remove inner padding, for content that runs edge to edge (tables). */
  flush?: boolean;
  /** Heading level of the title; sections inside a page default to h2. */
  titleComponent?: "h2" | "h3";
  id?: string;
}

/**
 * White rounded card with an optional title row (Horizon UI card header:
 * 24px bold title, actions on the right).
 */
export function SectionCard({
  title,
  subtitle,
  actions,
  children,
  flush = false,
  titleComponent = "h2",
  id,
}: SectionCardProps) {
  const hasHeader = Boolean(title || actions);
  return (
    <Card id={id} component="section" sx={{ overflow: "hidden" }}>
      {hasHeader && (
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          justifyContent="space-between"
          alignItems={{ xs: "stretch", sm: "center" }}
          sx={{ px: { xs: 2, sm: 3 }, pt: { xs: 2, sm: 2.5 }, pb: flush ? 2 : 0 }}
        >
          <Box sx={{ minWidth: 0 }}>
            {title && (
              <Typography variant="h5" component={titleComponent}>
                {title}
              </Typography>
            )}
            {subtitle && (
              <Typography variant="body2" color="text.secondary" component="div" sx={{ mt: 0.5 }}>
                {subtitle}
              </Typography>
            )}
          </Box>
          {actions && (
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ rowGap: 1 }}>
              {actions}
            </Stack>
          )}
        </Stack>
      )}
      <Box sx={flush ? undefined : { px: { xs: 2, sm: 3 }, py: { xs: 2, sm: 2.5 } }}>{children}</Box>
    </Card>
  );
}
