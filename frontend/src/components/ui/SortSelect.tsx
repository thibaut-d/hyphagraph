import { useCallback, useState } from "react";
import { MenuItem, TextField } from "@mui/material";
import { useTranslation } from "react-i18next";

interface SortSelectProps<T extends string> {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
  id: string;
}

/** Compact "Sort by" select for list page headers. */
export function SortSelect<T extends string>({ value, options, onChange, id }: SortSelectProps<T>) {
  const { t } = useTranslation();
  return (
    <TextField
      select
      id={id}
      size="small"
      label={t("common.sort_by", "Sort by")}
      value={value}
      onChange={(event) => onChange(event.target.value as T)}
      sx={{ minWidth: 200 }}
    >
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value}>
          {option.label}
        </MenuItem>
      ))}
    </TextField>
  );
}

/**
 * Sort choice remembered in this browser. Storage can be unavailable
 * (private mode); the default then applies, nothing else depends on it.
 */
export function useStoredSort<T extends string>(storageKey: string, allowed: readonly T[], fallback: T) {
  const [sort, setSortState] = useState<T>(() => {
    try {
      const stored = window.localStorage.getItem(storageKey);
      return stored && (allowed as readonly string[]).includes(stored) ? (stored as T) : fallback;
    } catch {
      return fallback;
    }
  });
  const setSort = useCallback(
    (next: T) => {
      setSortState(next);
      try {
        window.localStorage.setItem(storageKey, next);
      } catch {
        // Not remembered across visits; the current page still uses it.
      }
    },
    [storageKey],
  );
  return [sort, setSort] as const;
}
