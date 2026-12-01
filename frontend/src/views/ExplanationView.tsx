import { Alert } from "@mui/material";
import { Navigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { claimPath } from "../utils/claimPresentation";

/**
 * Route shim: `/explain/:entityId/:claimId` redirects to the canonical claim page
 * `/entities/:id/claims/:claimId`.
 */
export function ExplanationView() {
  const { entityId, claimId } = useParams<{ entityId: string; claimId: string }>();
  const { t } = useTranslation();

  if (!entityId || !claimId) {
    return (
      <Alert severity="error">
        {t("common.error", "An error occurred")}
      </Alert>
    );
  }

  return <Navigate to={claimPath(entityId, claimId)} replace />;
}
