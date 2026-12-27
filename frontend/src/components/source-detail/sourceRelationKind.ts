import type { TFunction } from "i18next";

export function sourceRelationKind(kind: string | null | undefined, t: TFunction) {
  return kind === "other" ? t("sources.other_relation_kind", "Other relation") : kind;
}
