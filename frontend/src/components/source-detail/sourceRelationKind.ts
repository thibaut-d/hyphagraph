import type { TFunction } from "i18next";

export function sourceRelationKind(kind: string | null | undefined, t: TFunction) {
  if (kind === "other") return t("sources.other_relation_kind", "Statement");
  return kind ? t(`extraction_preview.relation.relationType.${kind}`, kind) : kind;
}
