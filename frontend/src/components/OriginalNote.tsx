import { Box } from "@mui/material";
import { useTranslation } from "react-i18next";

/** The English note kept under its counterpart in the reader's language. */
export function OriginalNote({ text }: { text?: string }) {
  const { t } = useTranslation();
  if (!text) return null;
  return (
    <Box component="span" sx={{ display: "block", mt: 0.5, fontSize: "0.75rem" }}>
      {t("evidence.original_note", "Original note in English:")} <span lang="en">{text}</span>
    </Box>
  );
}
