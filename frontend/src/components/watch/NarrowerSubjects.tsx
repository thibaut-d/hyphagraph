import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Box, Checkbox, FormControlLabel, Link, Typography } from "@mui/material";

import type { WatchSubject } from "../../api/watch";
import { subjectLabel } from "../../utils/watchPresentation";

const SHOWN = 5;

interface NarrowerSubjectsProps {
  subjects: WatchSubject[];
  included: boolean;
  onChange: (included: boolean) => void;
}

/** Says which subtypes the lists cover, and allows leaving them out. */
export function NarrowerSubjects({ subjects, included, onChange }: NarrowerSubjectsProps) {
  const { t, i18n } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const names = subjects.map((subject) => subjectLabel(subject, i18n.language))
    .sort((a, b) => a.localeCompare(b, i18n.language));
  const hidden = names.length - SHOWN;
  return (
    <Box sx={{ mb: 1 }}>
      <FormControlLabel
        control={<Checkbox size="small" checked={included} onChange={(event) => onChange(event.target.checked)} />}
        label={t("watch.narrower", { count: names.length })}
      />
      {included && (
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
          {(expanded ? names : names.slice(0, SHOWN)).join(", ")}
          {hidden > 0 && (
            <>
              {" "}
              <Link component="button" type="button" variant="body2" onClick={() => setExpanded(!expanded)} sx={{ verticalAlign: "baseline" }}>
                {expanded ? t("watch.less", "Show less") : t("watch.narrower_more", { count: hidden })}
              </Link>
            </>
          )}
        </Typography>
      )}
    </Box>
  );
}
