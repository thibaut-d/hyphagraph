import { createContext } from "react";
import type { ReportOrigin, ReportSubject } from "../../api/bugReport";

/** Opens the report dialog about the reading on screen. Absent outside the application shell. */
export const ReportContext = createContext<((subject: ReportSubject, origin?: ReportOrigin) => void) | null>(null);
