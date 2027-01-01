import { useContext } from "react";
import { useTranslation } from "react-i18next";
import { Box, Button, IconButton, Stack, TextField, Typography } from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";

import { QUESTION_FIELDS } from "../../api/workshop";
import type { LiteratureSearch } from "../../api/workshop";
import { SectionCard } from "../ui";
import { DraftsContext, shiftSearchDrafts } from "./drafts";
import { NumberField } from "./NumberField";
import { today } from "./shared";
import type { StepProps } from "./shared";

export function QuestionStep({ dossier, onChange }: StepProps) {
  const { t } = useTranslation();
  const drafts = useContext(DraftsContext);
  const { question, searches } = dossier;
  const changeSearch = (index: number, change: Partial<LiteratureSearch>) => onChange({
    ...dossier, searches: searches.map((search, i) => (i === index ? { ...search, ...change } : search)),
  });

  return (
    <Stack spacing={3}>
      <SectionCard title={t("metaAnalysis.question.title")} subtitle={t("metaAnalysis.question.one_measure")}>
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
          {QUESTION_FIELDS.map((field) => (
            <TextField
              key={field} size="small" label={t(`metaAnalysis.question.${field}`)} value={question[field]}
              placeholder={t(`metaAnalysis.question.hint.${field}`)}
              onChange={(event) => onChange({ ...dossier, question: { ...question, [field]: event.target.value } })}
              sx={field === "text" ? { gridColumn: "1 / -1" } : undefined}
              slotProps={{ htmlInput: { maxLength: 2000 }, inputLabel: { shrink: true } }}
            />
          ))}
        </Box>
      </SectionCard>
      <SectionCard title={t("metaAnalysis.search.title")} subtitle={t("metaAnalysis.search.help")}>
        <Stack spacing={2}>
          {searches.map((search, index) => (
            <Box
              key={index} role="group" aria-label={`${t("metaAnalysis.search.title")} ${index + 1}`}
              sx={{ display: "grid", gap: 1.5, alignItems: "start", gridTemplateColumns: { xs: "1fr 1fr", md: "160px minmax(0, 1fr) 160px 120px 40px" } }}
            >
              <TextField
                size="small" label={t("metaAnalysis.search.database")} value={search.database}
                onChange={(event) => changeSearch(index, { database: event.target.value })}
                slotProps={{ htmlInput: { maxLength: 200 } }}
              />
              <TextField
                size="small" multiline maxRows={6} label={t("metaAnalysis.search.query")} value={search.query}
                onChange={(event) => changeSearch(index, { query: event.target.value })}
                sx={{ gridColumn: { xs: "1 / -1", md: "auto" }, gridRow: { xs: 2, md: "auto" } }}
                slotProps={{ htmlInput: { maxLength: 5000 } }}
              />
              <TextField
                // Uncontrolled: a date being typed is not a date yet.
                key={`${searches.length}-${index}`}
                size="small" type="date" label={t("metaAnalysis.search.day")} defaultValue={search.day}
                onChange={(event) => { if (event.target.value) changeSearch(index, { day: event.target.value }); }}
                onBlur={(event) => { if (!event.target.value) event.target.value = search.day; }}
                slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: "9999-12-31" } }}
              />
              <NumberField
                key={`results-${searches.length}-${index}`} draft={`search-${index}:results`}
                label={t("metaAnalysis.search.results")} value={search.results} min={0} max={1e8} whole
                onChange={(results) => changeSearch(index, { results })}
              />
              <IconButton
                aria-label={t("metaAnalysis.search.delete", { number: index + 1 })} sx={{ justifySelf: "end" }}
                onClick={() => {
                  shiftSearchDrafts(drafts, index);
                  onChange({ ...dossier, searches: searches.filter((_, i) => i !== index) });
                }}
              >
                <DeleteOutlineRoundedIcon />
              </IconButton>
            </Box>
          ))}
          <Box>
            <Button
              variant="outlined" startIcon={<AddRoundedIcon />} disabled={searches.length >= 100}
              onClick={() => onChange({
                ...dossier, searches: [...searches, { database: "PubMed", query: "", day: today(), results: null }],
              })}
            >
              {t("metaAnalysis.search.add")}
            </Button>
          </Box>
          {searches.length >= 100 && <Typography variant="body2">100 / 100</Typography>}
        </Stack>
      </SectionCard>
    </Stack>
  );
}
