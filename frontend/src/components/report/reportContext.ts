import { createContext } from "react";
import type { ReportSubject } from "../../api/bugReport";

/** Opens the report dialog about the reading on screen. Absent outside the application shell. */
export const ReportContext = createContext<((subject: ReportSubject) => void) | null>(null);
