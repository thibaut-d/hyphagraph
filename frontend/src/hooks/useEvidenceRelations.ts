import { useEffect, useState } from "react";

import { getSourcesBatch } from "../api/sources";
import type { InferenceRead } from "../types/inference";
import type { RelationRead } from "../types/relation";
import type { SourceRead } from "../types/source";
import { usePageErrorHandler } from "./usePageErrorHandler";

export interface EnrichedRelation extends RelationRead {
  source?: SourceRead | null;
}

export interface UseEvidenceRelationsResult {
  relations: EnrichedRelation[];
  sourceLoadFailures: string[];
}

export function useEvidenceRelations(
  entityId: string | undefined,
  relationIds: Set<string> | null,
  inference: InferenceRead | null | undefined,
): UseEvidenceRelationsResult {
  const handlePageError = usePageErrorHandler();
  const [relations, setRelations] = useState<EnrichedRelation[]>([]);
  const [sourceLoadFailures, setSourceLoadFailures] = useState<string[]>([]);

  useEffect(() => {
    if (!entityId || !inference) {
      setRelations([]);
      setSourceLoadFailures([]);
      return;
    }

    let isMounted = true;

    const loadRelations = async () => {
      try {
        const allRelations: RelationRead[] = [];
        if (inference.relations_by_kind) {
          Object.values(inference.relations_by_kind).forEach((items: unknown) => {
            if (Array.isArray(items)) {
              allRelations.push(...items);
            }
          });
        }

        const filteredRelations = relationIds
          ? allRelations.filter((relation) => relationIds.has(relation.id))
          : allRelations;

        if (isMounted) {
          setRelations(filteredRelations);
          setSourceLoadFailures([]);
        }

        let sourcesById: Record<string, SourceRead> = {};
        try {
          sourcesById = await getSourcesBatch(filteredRelations.map((relation) => relation.source_id));
        } catch {
          sourcesById = {};
        }
        const failedSourceIds: string[] = [];
        const enrichedRelations = filteredRelations.map((relation) => {
          const source = sourcesById[relation.source_id];
          if (!source) {
            failedSourceIds.push(relation.source_id);
            return relation;
          }
          return { ...relation, source };
        });

        if (isMounted) {
          setRelations(enrichedRelations);
          setSourceLoadFailures(Array.from(new Set(failedSourceIds)));
        }
      } catch (error) {
        if (isMounted) {
          setRelations([]);
          setSourceLoadFailures([]);
          handlePageError(error, "Failed to load evidence");
        }
      }
    };

    void loadRelations();

    return () => {
      isMounted = false;
    };
  }, [entityId, handlePageError, inference, relationIds]);

  return { relations, sourceLoadFailures };
}
