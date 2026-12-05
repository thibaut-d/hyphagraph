import { Fragment } from "react";
import { Box, alpha } from "@mui/material";

import { RESULT_ROLES } from "./roles";

const TAG = /<(population|intervention|comparator|measure|timing)>(.*?)<\/\1>/g;

/**
 * Renders a passage where `<role>…</role>` fragments are highlighted in the
 * role's colour, like a reader's marker. Unknown markup stays plain text.
 */
export function MarkedPassage({ text }: { text: string }) {
  const parts: Array<{ role?: string; text: string }> = [];
  let last = 0;
  for (const match of text.matchAll(TAG)) {
    if (match.index! > last) parts.push({ text: text.slice(last, match.index) });
    parts.push({ role: match[1], text: match[2] });
    last = match.index! + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });

  return (
    <>
      {parts.map((part, i) => {
        const role = RESULT_ROLES.find((r) => r.id === part.role);
        if (!role) return <Fragment key={i}>{part.text}</Fragment>;
        return (
          <Box
            key={i}
            component="mark"
            data-role={role.id}
            sx={{
              bgcolor: alpha(role.color, 0.18),
              color: "inherit",
              borderBottom: `3px solid ${role.color}`,
              px: 0.4,
              borderRadius: 0.5,
              boxDecorationBreak: "clone",
              WebkitBoxDecorationBreak: "clone",
            }}
          >
            {part.text}
          </Box>
        );
      })}
    </>
  );
}
