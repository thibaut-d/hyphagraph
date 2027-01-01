import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Autocomplete, Box, TextField, Typography } from "@mui/material";

import { listSources } from "../../api/sources";
import type { Study } from "../../api/workshop";
import { studyFromSource } from "../../utils/dossier";
import { designLabel } from "../../utils/watchPresentation";
import { useDebounce } from "../../hooks/useDebounce";
import type { SourceRead } from "../../types/source";

interface SourceFinderProps {
  /** Sources already in the dossier. */
  taken: Set<string>;
  disabled: boolean;
  onAdd: (study: Partial<Study> & { label: string }) => void;
}

export function SourceFinder({ taken, disabled, onAdd }: SourceFinderProps) {
  const { t } = useTranslation();
  const [input, setInput] = useState("");
  const [answer, setAnswer] = useState<{ query: string; items: SourceRead[]; failed: boolean } | null>(null);
  const typed = input.trim();
  const query = useDebounce(typed, 300);

  useEffect(() => {
    if (query.length < 2) return;
    let active = true;
    listSources({ search: query, sort: "relevance", limit: 12 })
      .then(({ items }) => { if (active) setAnswer({ query, items, failed: false }); })
      .catch(() => { if (active) setAnswer({ query, items: [], failed: true }); });
    return () => { active = false; };
  }, [query]);

  const ready = typed.length >= 2 && answer?.query === typed;
  return (
    <Autocomplete
      size="small" fullWidth disabled={disabled}
      options={ready ? answer.items : []} value={null} blurOnSelect={false}
      inputValue={input} onInputChange={(_, value, reason) => { if (reason !== "reset") setInput(value); }}
      onChange={(_, source) => { if (source) onAdd(studyFromSource(source)); }}
      filterOptions={(options) => options}
      getOptionKey={(source) => source.id} getOptionLabel={(source) => source.title}
      getOptionDisabled={(source) => taken.has(source.id)}
      loading={typed.length >= 2 && !ready} loadingText={t("common.loading")}
      noOptionsText={t(`metaAnalysis.studies.${typed.length < 2 ? "type_to_find" : answer?.failed ? "find_failed" : "none_found"}`)}
      renderOption={({ key, ...props }, source) => (
        <Box component="li" key={key} {...props} sx={{ display: "block !important" }}>
          <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{source.title}</Typography>
          <Typography variant="caption" color="text.secondary">
            {[designLabel(source.source_metadata?.study_design as string | undefined, t), source.authors?.[0], source.origin, source.year, taken.has(source.id) && t("metaAnalysis.studies.already")]
              .filter(Boolean).join(" · ")}
          </Typography>
        </Box>
      )}
      renderInput={(params) => (
        <TextField {...params} label={t("metaAnalysis.studies.find")} placeholder={t("metaAnalysis.studies.find_hint")} />
      )}
    />
  );
}
