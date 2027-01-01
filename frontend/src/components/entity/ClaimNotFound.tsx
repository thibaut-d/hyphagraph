import { Alert, Button } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";

import type { EntityRead } from "../../types/entity";
import { entityPath } from "../../utils/entityPath";

/** A result link that leads nowhere: say so, and offer the record it belonged to. */
export function ClaimNotFound({ entity }: { entity: EntityRead }) {
  const { t } = useTranslation();
  return (
    <Alert
      severity="warning"
      action={
        <Button component={RouterLink} to={entityPath(entity)} color="inherit" size="small">
          {t("claim.not_found_action", "See the current results")}
        </Button>
      }
    >
      {t(
        "claim.not_found",
        "This result no longer exists at this address. The data may have been reorganised since the link was saved.",
      )}
    </Alert>
  );
}
