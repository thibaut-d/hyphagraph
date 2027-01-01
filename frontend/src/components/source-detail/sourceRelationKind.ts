import type { TFunction } from "i18next";
import { formatRelationKind } from "../../utils/relationPresentation";

export function sourceRelationKind(kind: string | null | undefined, t: TFunction) {
  return kind ? formatRelationKind(kind, t) : kind;
}
