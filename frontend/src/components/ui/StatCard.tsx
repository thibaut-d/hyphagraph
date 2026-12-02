import type { ReactNode } from "react";
import { Box, Card, Stack, Typography } from "@mui/material";
import type { SvgIconProps } from "@mui/material";
import type { ComponentType } from "react";

interface StatCardProps {
  label: ReactNode;
  value: ReactNode;
  icon?: ComponentType<SvgIconProps>;
  /** Secondary line under the value (breakdown, explanation). */
  hint?: ReactNode;
  /** Links or buttons on the right (create, view all). */
  action?: ReactNode;
}

/**
 * Counter card (Horizon UI "Small_Earnings"): round icon, grey label, large
 * navy value.
 */
export function StatCard({ label, value, icon: Icon, hint, action }: StatCardProps) {
  return (
    <Card sx={{ height: "100%" }}>
      <Stack direction="row" spacing={2} alignItems="center" sx={{ p: 2.5 }}>
        {Icon && (
          <Box
            aria-hidden
            sx={{
              flexShrink: 0,
              width: 56,
              height: 56,
              borderRadius: "50%",
              display: "grid",
              placeItems: "center",
              bgcolor: "background.default",
              color: "primary.main",
            }}
          >
            <Icon />
          </Box>
        )}
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="body2" color="text.secondary" fontWeight={500}>
            {label}
          </Typography>
          <Typography variant="h5" component="p" sx={{ fontVariantNumeric: "tabular-nums" }}>
            {value}
          </Typography>
          {hint && (
            <Typography variant="caption" color="text.secondary" component="div">
              {hint}
            </Typography>
          )}
        </Box>
        {action && (
          <Stack spacing={0.5} alignItems="flex-end" sx={{ flexShrink: 0 }}>
            {action}
          </Stack>
        )}
      </Stack>
    </Card>
  );
}
