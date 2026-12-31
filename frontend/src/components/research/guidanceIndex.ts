import type { ClaimInference, InferenceRead } from '../../types/inference';
import type { SourceRead } from '../../types/source';
import { assertionText, recordedText } from './readingTrail';

export interface GuidanceSelection {
  reading: InferenceRead;
  claims: ClaimInference[];
  slug: string;
}

export interface IndexedStatement {
  relation: string;
  source: string;
  key: string;
  kind: string;
  jurisdiction: string;
  scope: string;
  statement: string;
  model: string;
  url?: string;
}

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

// A caller may narrow a claim to a subset of its original relations, never widen it.
export function indexedStatements({ reading, claims, slug }: GuidanceSelection) {
  const members = new Map(
    (reading.claim_inferences ?? [])
      .filter((c) =>
        c.participants.some((p) => p.entity_id === reading.entity_id && p.entity_slug === slug),
      )
      .map((c) => [c.claim_id, new Set(c.relation_ids)]),
  );
  const allowed = new Set<string>();
  for (const claim of claims) {
    const original = members.get(claim.claim_id);
    for (const id of claim.relation_ids) if (original?.has(id)) allowed.add(id);
  }
  const found: IndexedStatement[] = [];
  for (const row of Object.values(reading.relations_by_kind).flat()) {
    if (
      !allowed.has(row.id) ||
      row.status !== 'confirmed' ||
      row.evidence_context?.statement_kind !== 'background' ||
      !uuid.test(row.id) ||
      !uuid.test(row.source_id)
    )
      continue;
    const key = recordedText(row.scope?.guidance_key);
    const kind = recordedText(row.scope?.guidance_type);
    const jurisdiction = recordedText(row.scope?.jurisdiction);
    const scope = recordedText(row.scope?.guidance_scope);
    const statement = assertionText(row);
    const model = recordedText(row.created_with_llm);
    if (
      !key ||
      !kind ||
      !scope ||
      !jurisdiction ||
      !statement ||
      !model ||
      !row.roles.some((r) => r.entity_id === reading.entity_id && r.entity_slug === slug)
    )
      continue;
    found.push({
      relation: row.id,
      source: row.source_id,
      key,
      kind,
      jurisdiction,
      scope,
      statement,
      model,
      url: recordedText(row.scope?.passage_url),
    });
  }
  return found;
}

function safeDocument(raw: string) {
  if (
    !/^https:\/\//i.test(raw) ||
    /[\\\s]/u.test(raw) ||
    Array.from(raw).some((ch) => ch.charCodeAt(0) < 32)
  )
    return;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return;
  }
  if (
    url.username ||
    url.password ||
    url.port ||
    !/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(url.hostname) ||
    /\.(?:local|localhost|internal)$/i.test(url.hostname)
  )
    return;
  return url;
}

// Only the fragment may differ from the confirmed source. Never guess a page from the AI text.
export function passageLink(item: IndexedStatement, source: SourceRead) {
  if (!item.url || source.id !== item.source || source.status !== 'confirmed') return;
  const target = safeDocument(item.url);
  const original = safeDocument(source.url);
  if (!target || !original) return;
  const anchor = target.hash;
  target.hash = '';
  original.hash = '';
  if (target.href !== original.href) return;
  if (anchor && !/^#(?:page=[1-9]\d{0,4}|[a-zA-Z][\w.:-]*)$/.test(anchor)) return;
  const page = anchor.match(/^#page=(\d+)$/)?.[1];
  const stated = item.statement.split(' — ')[0].match(/\bp\.\s*(\d+)\b/)?.[1];
  if (stated && page !== stated) return;
  return { href: target.href + anchor, page, anchored: !!anchor };
}

export function guidanceDocuments(items: IndexedStatement[], sources: Record<string, SourceRead>) {
  const groups = new Map<string, { source: SourceRead; rows: IndexedStatement[] }>();
  for (const item of items) {
    const source = sources[item.source];
    const meta = source?.source_metadata;
    if (
      !source ||
      source.id !== item.source ||
      source.status !== 'confirmed' ||
      !source.title.trim() ||
      !meta ||
      meta.guidance_type !== item.kind ||
      meta.jurisdiction !== item.jurisdiction ||
      meta.guidance_scope !== item.scope ||
      meta.guidance_document !== item.key.split('/')[0]
    )
      continue;
    const group = groups.get(source.id) ?? { source, rows: [] };
    group.rows.push(item);
    groups.set(source.id, group);
  }
  return Array.from(groups.values());
}

export function searchable(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\b([a-z])\.?\s*(\d+)\b/g, '$1$2')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
