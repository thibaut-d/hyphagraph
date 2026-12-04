import { Box, Button, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Link as RouterLink, isRouteErrorResponse, useRouteError } from "react-router-dom";

/** Unknown address, shown inside the layout (catch-all route). */
export function NotFoundView() {
  const { t } = useTranslation();
  return (
    <Box sx={{ py: 6, textAlign: "center" }} data-testid="not-found">
      <Typography variant="h4" component="h1" gutterBottom>{t("page_error.not_found_title")}</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>{t("page_error.not_found_text")}</Typography>
      <Stack direction="row" spacing={2} justifyContent="center">
        <Button component={RouterLink} to="/" variant="contained">{t("page_error.home")}</Button>
        <Button component={RouterLink} to="/search" variant="outlined">{t("page_error.search")}</Button>
      </Stack>
    </Box>
  );
}

/** A page that crashed while rendering: a plain message instead of React Router's
 * developer page ("Unexpected Application Error!"). */
export function RouteErrorView() {
  const { t } = useTranslation();
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) {
    return <Box sx={{ p: 2 }}><NotFoundView /></Box>;
  }
  return (
    <Box sx={{ py: 6, px: 2, textAlign: "center" }} data-testid="route-error">
      <Typography variant="h4" component="h1" gutterBottom>{t("page_error.crash_title")}</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>{t("page_error.crash_text")}</Typography>
      <Stack direction="row" spacing={2} justifyContent="center">
        <Button variant="contained" onClick={() => window.location.reload()}>{t("page_error.reload")}</Button>
        <Button href="/" variant="outlined">{t("page_error.home")}</Button>
      </Stack>
    </Box>
  );
}
