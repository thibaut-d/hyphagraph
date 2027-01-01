import type { JsonObject } from "./json";

/** What the journal published about the study since. */
export interface PublicationNotice {
  status: "retracted" | "withdrawn" | "concern";
  /** PubMed record of the notice. */
  pmid?: string | null;
  reference?: string | null;
}

export interface SourceRead {
  id: string;
  created_at: string;
  kind: string;
  title: string;
  authors?: string[] | null;
  year?: number | null;
  origin?: string | null;
  url: string;
  trust_level?: number | null;
  summary?: Record<string, string> | null;
  source_metadata?: JsonObject | null;
  created_with_llm?: string | null;
  created_by_user_id?: string | null;
  status: "draft" | "confirmed";
  llm_review_status?: string | null;
  document_format?: string | null;
  document_file_name?: string | null;
  document_extracted_at?: string | null;
  graph_usage_count?: number;
  publication_notice?: PublicationNotice | null;
}

export interface SourceWrite {
  kind: string;
  title: string;
  authors?: string[] | null;
  year?: number | null;
  origin?: string | null;
  url: string;
  trust_level?: number | null;
  summary?: Record<string, string> | null;
  source_metadata?: JsonObject | null;
  created_with_llm?: string | null;
}
