import { useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { TextField } from "@mui/material";

import { readNumber, writeNumber } from "../../utils/numberEntry";
import type { NumberLimits } from "../../utils/numberEntry";
import { DraftsContext } from "./drafts";

interface NumberFieldProps extends NumberLimits {
  /** Where an unreadable entry is kept while the field is hidden. */
  draft: string;
  label: string;
  /** Name read aloud when the visible label is short. */
  name?: string;
  value: number | null;
  onChange: (value: number | null) => void;
}

/** What is typed stays visible; only a readable number enters the dossier. */
export function NumberField({ draft, label, name, value, onChange, ...limits }: NumberFieldProps) {
  const { t, i18n } = useTranslation();
  const drafts = useContext(DraftsContext);
  const [text, setText] = useState(() => (value === null && drafts.get(draft)) || writeNumber(value, i18n.language));
  const sent = useRef(value);
  const { problem } = readNumber(text, i18n.language, limits);

  // Another dossier was opened: show its value.
  useEffect(() => {
    if (value === sent.current) return;
    sent.current = value;
    setText(writeNumber(value, i18n.language));
  }, [value, i18n.language]);

  return (
    <TextField
      size="small" fullWidth label={label} value={text}
      error={problem !== undefined} helperText={problem && t(`metaAnalysis.number.${problem}`)}
      onChange={(event) => {
        setText(event.target.value);
        const { value: next, problem: refused } = readNumber(event.target.value, i18n.language, limits);
        if (refused) drafts.set(draft, event.target.value);
        else drafts.delete(draft);
        sent.current = next;
        if (next !== value) onChange(next);
      }}
      slotProps={{ htmlInput: { inputMode: limits.min === undefined ? "text" : "decimal", "aria-label": name, autoComplete: "off" } }}
    />
  );
}
