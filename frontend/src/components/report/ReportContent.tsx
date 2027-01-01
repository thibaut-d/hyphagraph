import { useContext, useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@mui/material";
import FlagIcon from "@mui/icons-material/OutlinedFlagRounded";

import type { ReportOrigin, ReportSubject } from "../../api/bugReport";
import { ReportContext } from "./reportContext";

/** "Report an error" next to a reading: the report keeps its identifier and version. */
export function ReportContent({ origin, ...subject }: ReportSubject & { origin?: ReportOrigin }) {
  const open = useContext(ReportContext);
  const { t } = useTranslation();
  if (!open) return null;
  return (
    <Button
      size="small"
      startIcon={<FlagIcon />}
      onClick={() => (origin ? open(subject, origin) : open(subject))}
      sx={{ alignSelf: "start", minHeight: 44, color: "text.secondary" }}
    >
      {t("bug_report.content_action", "Report an error")}
    </Button>
  );
}

/** The same button, also opened by `?report=ai`: the link an assistant gives to its reader. */
export function LinkedReport({ type, id, version, title }: ReportSubject) {
  const open = useContext(ReportContext);
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const asked = params.get("report") === "ai";
  // The dialog can be closed by mistake: the button then opens the assistant's report again.
  const [assisted, setAssisted] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !asked) return;
    open({ type, id, version, title }, "ai_assisted");
    setAssisted(id);
    // Once: closing the dialog and reloading must not open it again.
    setParams(
      (current) => {
        current.delete("report");
        return current;
      },
      { replace: true, state },
    );
  }, [open, asked, type, id, version, title, setParams, state]);

  return (
    <ReportContent
      type={type} id={id} version={version} title={title}
      origin={assisted === id ? "ai_assisted" : undefined}
    />
  );
}
