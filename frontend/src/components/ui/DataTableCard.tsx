import type { ReactNode } from "react";
import { Box, Table, TableContainer } from "@mui/material";

import { SectionCard } from "./SectionCard";
import type { SectionCardProps } from "./SectionCard";

interface DataTableCardProps extends Omit<SectionCardProps, "flush" | "children"> {
  /** `TableHead` and `TableBody` of the table. */
  children: ReactNode;
  /** Accessible name of the table. */
  "aria-label": string;
  /** Compact rows for data-heavy views (evidence, review). */
  dense?: boolean;
  /** Pagination, totals or "load more" under the table. */
  footer?: ReactNode;
}

/**
 * Table inside a card (Horizon UI "Complex Table"): header row in small grey
 * capitals, separators only between rows. Column styling comes from the theme
 * (`MuiTableCell`); `dense` keeps evidence tables readable at volume.
 */
export function DataTableCard({
  children,
  dense = false,
  footer,
  "aria-label": ariaLabel,
  ...cardProps
}: DataTableCardProps) {
  return (
    <SectionCard {...cardProps} flush>
      <TableContainer>
        <Table
          size={dense ? "small" : "medium"}
          aria-label={ariaLabel}
          sx={{
            "& .MuiTableCell-root:first-of-type": { pl: { xs: 2, sm: 3 } },
            "& .MuiTableCell-root:last-of-type": { pr: { xs: 2, sm: 3 } },
            "& .MuiTableBody-root .MuiTableRow-root:last-of-type .MuiTableCell-root": {
              borderBottom: 0,
            },
          }}
        >
          {children}
        </Table>
      </TableContainer>
      {footer && (
        <Box sx={{ px: { xs: 2, sm: 3 }, py: 1.5, borderTop: 1, borderColor: "divider" }}>{footer}</Box>
      )}
    </SectionCard>
  );
}
