import type { ConsultationSource } from './ConsultationSources';

type PdfCheck = typeof import('./consultationPdfChecks.json');

// Match an independently checked PDF to the exact archived reference.
// A matching document never establishes which source revision was used at import.
export function checkedPdfPassage(source: ConsultationSource, registry: PdfCheck) {
  const { source: origin, passages, pdfUrl } = registry;
  const matches = passages.filter((entry) => entry.relation_id === source.relation_id);
  if (matches.length !== 1) return;
  const [entry] = matches;
  if (
    source.source_id !== origin.source_id ||
    source.source_revision_id !== origin.source_revision_id ||
    source.issuer !== origin.issuer ||
    source.title !== origin.title ||
    source.edition !== origin.edition ||
    source.scope !== origin.scope ||
    source.grade !== origin.grade ||
    source.basis !== origin.basis ||
    source.recorded !== origin.recorded ||
    source.relation_revision_id !== entry.relation_revision_id ||
    source.digest !== entry.digest ||
    source.span_sha256 !== entry.span_sha256 ||
    source.locator !== entry.locator ||
    source.url !== `${pdfUrl}#page=${entry.page}`
  )
    return;
  return entry;
}
