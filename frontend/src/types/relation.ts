export interface RoleRead {
  id: string;
  relation_revision_id: string;
  entity_id: string;
  role_type: string;
  weight?: number | null;
  coverage?: number | null;
  entity_slug?: string | null;
  display_names?: Record<string, string>;
  disagreement?: number | null;
}

export interface RelationRevisionRead {
  id: string;
  relation_id: string;
  kind?: string | null;
  direction?: string | null;
  confidence?: number | null;
  scope?: Record<string, unknown> | null;
  evidence_context?: Record<string, unknown> | null;
  notes?: string | Record<string, string> | null;
  created_with_llm?: string | null;
  created_by_user_id?: string | null;
  created_at: string;
  is_current: boolean;
  status: string;
  llm_review_status?: string | null;
  roles: RoleRead[];
}

export interface PassageRead {
  source_revision_id: string;
  relation_revision_id: string;
  doi: string;
  document_sha256: string;
  block: string;
  position: number;
  column: number | null;
  start: number;
  url: string;
  locator: string;
  excerpt: string;
  assessment: "located" | "scope" | "conflict";
  note: Record<"en" | "fr", string>;
}

export interface ArticleLocation {
  kind: "row" | "paragraph" | "caption";
  block: string;
  position: number;
  column?: number | null;
  column_label?: string | null;
  preceding_label?: string | null;
  label?: string | null;
  start: number;
  note_start: number;
  length: number;
  excerpt: string;
  excerpt_sha256: string;
  document_sha256: string;
}

// A proposed passage in the source XML is not a substring of the
// transcribed assertion and has no offset in the import note.
export interface ArticleCandidate extends Omit<ArticleLocation, "kind" | "column" | "note_start" | "column_label"> {
  kind: "row" | "paragraph";
  column: null;
  context_sha256: string;
  status: "candidate";
  model: string;
  checked_on: string;
  human_reviewed: false;
}

export interface TranscriptionRef {
  article?: ArticleLocation | null;
  article_candidate?: ArticleCandidate | null;
  ambiguous?: boolean;
  pmid: string;
  pmcid?: string | null;
  source_revision_id: string;
  relation_revision_id: string;
  line: number;
}

export interface AbstractMatch {
  pmid: string;
  source_revision_id: string;
  relation_revision_id: string;
  abstract_sha256: string;
  paragraph: number;
  start: number;
  end: number;
}

export interface RelationRead {
  abstract_match?: AbstractMatch | null;
  transcription_ref?: TranscriptionRef | null;
  passage?: PassageRead | null;
  id: string;
  created_at: string;
  updated_at: string;
  source_id: string;
  source_title?: string | null;
  source_year?: number | null;
  kind?: string | null;
  direction?: string | null;
  confidence?: number | null;
  scope?: Record<string, unknown> | null;
  evidence_context?: Record<string, unknown> | null;
  notes?: string | Record<string, string> | null;
  created_with_llm?: string | null;
  status: "draft" | "confirmed";
  llm_review_status?: string | null;
  roles: RoleRead[];
}
