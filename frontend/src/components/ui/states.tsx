import type { ComponentType, ReactNode } from "react";
import { Box, Button, CircularProgress, Skeleton, Stack, Typography } from "@mui/material";
import type { SvgIconProps } from "@mui/material";
import InboxRoundedIcon from "@mui/icons-material/InboxRounded";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import { useTranslation } from "react-i18next";

interface LoadingStateProps {
  /** Announced to assistive technologies. */
  label?: string;
  /** `spinner` for a whole page or panel, `rows` for a list placeholder. */
  variant?: "spinner" | "rows";
  rows?: number;
}

export function LoadingState({ label, variant = "spinner", rows = 4 }: LoadingStateProps) {
  const { t } = useTranslation();
  const accessibleLabel = label ?? t("common.loading", "Loading…");

  if (variant === "rows") {
    return (
      <Stack spacing={1.5} role="status" aria-label={accessibleLabel} aria-busy="true">
        {Array.from({ length: rows }, (_, index) => (
          <Box key={index}>
            <Skeleton variant="text" width={`${70 - (index % 3) * 15}%`} sx={{ fontSize: "1rem" }} />
            <Skeleton variant="text" width="40%" sx={{ fontSize: "0.875rem" }} />
          </Box>
        ))}
      </Stack>
    );
  }

  return (
    <Box role="status" aria-label={accessibleLabel} sx={{ display: "flex", justifyContent: "center", py: 6 }}>
      <CircularProgress aria-label={accessibleLabel} />
    </Box>
  );
}

interface EmptyStateProps {
  title: ReactNode;
  description?: ReactNode;
  icon?: ComponentType<SvgIconProps>;
  /** Call to action, e.g. a button to clear filters or create an item. */
  action?: ReactNode;
}

export function EmptyState({ title, description, icon: Icon = InboxRoundedIcon, action }: EmptyStateProps) {
  return (
    <Stack alignItems="center" spacing={1.5} sx={{ py: 6, px: 2, textAlign: "center" }}>
      <Box
        aria-hidden
        sx={{
          width: 64,
          height: 64,
          borderRadius: "50%",
          display: "grid",
          placeItems: "center",
          bgcolor: "background.default",
          color: "primary.main",
        }}
      >
        <Icon />
      </Box>
      <Typography variant="h6" component="p">
        {title}
      </Typography>
      {description && (
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 480 }}>
          {description}
        </Typography>
      )}
      {action}
    </Stack>
  );
}

interface ErrorStateProps {
  title?: ReactNode;
  message: ReactNode;
  onRetry?: () => void;
  /** Technical details, typically `<ErrorDetails compact />`. */
  details?: ReactNode;
}

/**
 * Visible failure: the message is always shown, never replaced by an empty
 * state, so a failed load cannot pass for "no data".
 */
export function ErrorState({ title, message, onRetry, details }: ErrorStateProps) {
  const { t } = useTranslation();
  return (
    <Stack role="alert" alignItems="center" spacing={1.5} sx={{ py: 6, px: 2, textAlign: "center" }}>
      <ErrorOutlineRoundedIcon aria-hidden sx={{ fontSize: 48, color: "error.main" }} />
      <Typography variant="h6" component="p">
        {title ?? t("common.error", "An error occurred")}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 520 }}>
        {message}
      </Typography>
      {onRetry && (
        <Button variant="outlined" onClick={onRetry}>
          {t("common.retry", "Try again")}
        </Button>
      )}
      {details && <Box sx={{ width: "100%", maxWidth: 640, textAlign: "left" }}>{details}</Box>}
    </Stack>
  );
}
