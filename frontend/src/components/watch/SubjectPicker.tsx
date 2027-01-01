import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Autocomplete, Box, TextField, Typography } from "@mui/material";

import { searchWatchSubjects } from "../../api/watch";
import type { WatchSubjectOption } from "../../api/watch";
import { useDebounce } from "../../hooks/useDebounce";
import { subjectLabel } from "../../utils/watchPresentation";

export interface ChosenSubject {
  slug: string;
  label: string;
}

type Option = ChosenSubject & Partial<Pick<WatchSubjectOption, "category" | "matched" | "recent_count">>;

interface SubjectPickerProps {
  value: ChosenSubject[];
  onChange: (subjects: ChosenSubject[]) => void;
}

/** Several subjects, found by any of their names. Opens on the most studied ones. */
export function SubjectPicker({ value, onChange }: SubjectPickerProps) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [options, setOptions] = useState<Option[]>([]);
  const [answered, setAnswered] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const typed = input.trim();
  const query = useDebounce(typed, 250);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setFailed(false);
    searchWatchSubjects(query, controller.signal)
      .then((found) => {
        if (controller.signal.aborted) return;
        setOptions(found.map((option) => ({ ...option, label: subjectLabel(option, language) })));
        setAnswered(query);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setOptions([]);
        setFailed(true);
        setAnswered(query);
      });
    return () => controller.abort();
  }, [open, query, language]);

  // Options answering an earlier text must not be picked with Enter.
  const loading = open && answered !== typed;

  return (
    <Autocomplete
      multiple
      size="small"
      open={open}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      options={loading ? [] : options}
      value={value as Option[]}
      onChange={(_, chosen) => onChange(chosen.map(({ slug, label }) => ({ slug, label })))}
      inputValue={input}
      onInputChange={(_, text, reason) => {
        // "reset" only says that `value` is a new array, as when names arrive: keep what is typed.
        if (reason !== "reset") setInput(text);
      }}
      // The server already matched and ranked the names.
      filterOptions={(choices) => choices}
      filterSelectedOptions
      autoHighlight={typed !== ""}
      groupBy={typed ? undefined : () => t("watch.most_studied", "Most studied over the last two years")}
      getOptionKey={(option) => option.slug}
      getOptionLabel={(option) => option.label}
      isOptionEqualToValue={(a, b) => a.slug === b.slug}
      loading={loading}
      loadingText={t("common.loading", "Loading…")}
      noOptionsText={failed
        ? t("relations.filter_entity_error", "The entity search failed. Try again.")
        : t("watch.no_subject", "No subject matches. Try another name.")}
      renderOption={({ key, ...props }, option) => (
        <Box component="li" key={key} {...props} sx={{ display: "flex", gap: 2, justifyContent: "space-between !important" }}>
          <Box sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
            {option.label}
            <Typography variant="caption" color="text.secondary" component="div">
              {[
                option.category?.[language.split("-")[0]] ?? option.category?.en,
                option.matched && t("watch.also_named", { defaultValue: "also “{{name}}”", name: option.matched }),
              ].filter(Boolean).join(" · ")}
            </Typography>
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
            {t("watch.recent_count", { count: option.recent_count ?? 0 })}
          </Typography>
        </Box>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          label={t("watch.subjects", "Subjects")}
          placeholder={value.length
            ? t("watch.add_subject", "Add a subject")
            : t("watch.subjects_hint", "Disease, treatment, symptom…")}
        />
      )}
    />
  );
}
