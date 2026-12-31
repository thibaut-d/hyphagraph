import { useContext } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@mui/material";
import FlagIcon from "@mui/icons-material/OutlinedFlagRounded";

import type { ReportSubject } from "../../api/bugReport";
import { ReportContext } from "./reportContext";

/** "Report an error" next to a reading: the report keeps its identifier and version. */
export function ReportContent(subject: ReportSubject) {
  const open = useContext(ReportContext);
  const { t } = useTranslation();
  if (!open) return null;
  return (
    <Button
      size="small"
      startIcon={<FlagIcon />}
      onClick={() => open(subject)}
      sx={{ alignSelf: "start", minHeight: 44, color: "text.secondary" }}
    >
      {t("bug_report.content_action", "Report an error")}
    </Button>
  );
}
