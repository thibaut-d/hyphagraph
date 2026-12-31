import type { RelationRead } from '../../types/relation';
import type { StudyReading } from './studyReading';
import { ArticlePassage } from './ArticlePassage';
import { OriginalPassage } from './OriginalPassage';

type Result = Extract<StudyReading, { stale: false }>['results'][number];

export function StudyPassage({
  article,
  relation,
  expanded,
}: {
  article: Result['location'];
  relation: RelationRead;
  expanded?: boolean;
}) {
  return 'ref' in article ? (
    <ArticlePassage article={article} relation={relation} expanded={expanded} />
  ) : (
    <OriginalPassage relation={relation} expanded={expanded} />
  );
}
