import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Autocomplete, Button, MenuItem, Stack, TextField } from "@mui/material";

import { getSuggestions, suggestionQueryState } from "../../api/search";
import { useDebounce } from "../../hooks/useDebounce";

export interface EntityChoice {
  id: string;
  label: string;
}

/** Kinds recorded in the graph, most frequent first. */
const KINDS = [
  "treats", "associated_with", "causes", "prevalence_in", "increases_risk", "mechanism", "measures",
  "decreases_risk", "biomarker_for", "diagnoses", "prevents", "interacts_with", "predicts",
  "affects_population", "contraindicated", "metabolized_by", "other",
];

interface RelationFiltersProps {
  entity: EntityChoice | null;
  kind: string;
  onEntityChange: (entity: EntityChoice | null) => void;
  onKindChange: (kind: string) => void;
  onClear: () => void;
}

export function RelationFilters({ entity, kind, onEntityChange, onKindChange, onClear }: RelationFiltersProps) {
  const { t } = useTranslation();
  const [input, setInput] = useState("");
  // Only what the reader types is searched, not the name of the selected entity.
  const [typed, setTyped] = useState("");
  const [options, setOptions] = useState<EntityChoice[]>([]);
  const [answered, setAnswered] = useState("");
  const [failed, setFailed] = useState(false);
  const query = useDebounce(typed.trim(), 300);
  const searchable = suggestionQueryState(query) === "eligible";

  useEffect(() => {
    setOptions([]);
    setFailed(false);
    if (!searchable) return;
    const controller = new AbortController();
    getSuggestions(query, ["entity"], 20, controller.signal)
      .then(({ suggestions }) => {
        if (controller.signal.aborted) return;
        // An entity can match through several of its names: keep the best one.
        const byId = new Map<string, EntityChoice>();
        for (const { id, label, secondary } of suggestions) {
          // Without a matched name, the label is the slug.
          if (!byId.has(id)) byId.set(id, { id, label: secondary ? label : label.replace(/[_-]+/g, " ") });
        }
        setOptions([...byId.values()]);
        setAnswered(query);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setFailed(true);
        setAnswered(query);
      });
    return () => controller.abort();
  }, [query, searchable]);

  const kinds = kind && !KINDS.includes(kind) ? [...KINDS, kind] : KINDS;

  return (
    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 2, alignItems: { sm: "flex-start" } }}>
      <Autocomplete
        sx={{ flex: 1, minWidth: 0 }}
        size="small"
        options={options}
        value={entity}
        onChange={(_, choice) => onEntityChange(choice)}
        inputValue={input}
        onInputChange={(_, value, reason) => {
          setInput(value);
          setTyped(reason === "input" ? value : "");
        }}
        // The server already matched the names, including translations and synonyms.
        filterOptions={(choices) => choices}
        getOptionKey={(choice) => choice.id}
        getOptionLabel={(choice) => choice.label}
        isOptionEqualToValue={(a, b) => a.id === b.id}
        loading={searchable && answered !== query}
        loadingText={t("common.loading", "Loading…")}
        noOptionsText={
          failed
            ? t("relations.filter_entity_error", "The entity search failed. Try again.")
            : searchable
              ? t("relations.filter_entity_none", "No entity found")
              : t("relations.filter_entity_hint", "At least 3 letters, e.g. pregabalin")
        }
        renderInput={(params) => (
          <TextField
            {...params}
            label={t("relations.filter_entity", "Entity")}
            placeholder={t("relations.filter_entity_hint", "At least 3 letters, e.g. pregabalin")}
          />
        )}
      />
      <TextField
        select
        size="small"
        sx={{ minWidth: { sm: 240 } }}
        label={t("relations.filter_kind", "Relation type")}
        value={kind}
        onChange={(event) => onKindChange(event.target.value)}
        slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
      >
        <MenuItem value="">{t("relations.filter_kind_all", "All types")}</MenuItem>
        {kinds.map((value) => (
          <MenuItem key={value} value={value}>
            {t(`relations.kinds.${value}`, { defaultValue: value.replace(/[_-]+/g, " ") })}
          </MenuItem>
        ))}
      </TextField>
      {(entity || kind) && (
        <Button onClick={onClear} sx={{ minHeight: 40 }}>{t("relations.filter_clear", "Clear filters")}</Button>
      )}
    </Stack>
  );
}
