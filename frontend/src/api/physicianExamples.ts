import { apiFetch } from './client';
import type { PassageRead } from '../types/relation';
import type { CardText } from './researchReviews';
import type { Preparation } from './researchGraphs';

type Wording = { fr: string; en: string };

export interface PhysicianExample {
  entry: 'diagnosis' | 'treatment' | 'referral' | 'followup';
  origin: 'ai_draft';
  revision: string;
  question: Wording;
  context: Wording;
  replay?: {
    model: string;
    output_sha256: string;
    exclusivity_anchor_id: string;
    hold: 'missing_separate_evidence';
  } | null;
  branches: {
    id: string;
    label: Wording;
    answer: Wording;
    score: number | null;
    studies?: { topic: string; context: string; question: Wording; background_url: string } | null;
    form_url?: string | null;
    sources: {
      edition: string;
      locator: string;
      url: string;
      document_sha256: string;
      supports?: Wording | null;
    }[];
  }[];
}

export function listPhysicianExamples() {
  return apiFetch<PhysicianExample[]>('/physician/examples');
}

export type CareEntry = PhysicianExample['entry'];
export interface PublicationRef {
  id: string;
  entry: CareEntry;
  number: number;
}
export interface PriorPublication {
  published_at: string;
  changes_in_next: (keyof CardText | 'origin' | 'entry')[];
}
export interface PublishedCard extends PublicationRef, CardText {
  topic: string | null;
  citations?: NonNullable<Preparation['proposal']>['citations'];
  published_at: string;
  previous_publications?: PriorPublication[];
  origin: 'ai' | 'author';
  model: string | null;
  validated_at: string | null;
  omitted: number;
  omitted_directions: ('contradicts' | 'neutral' | 'supports' | 'conflict')[];
  evidence: {
    relation: string;
    revision: string;
    source: string;
    source_revision: string;
    direction: string | null;
    passage: PassageRead | null;
  }[];
}

export function listPublishedCards(entry: CareEntry) {
  return apiFetch<PublishedCard[]>('/physician/publications?entry=' + entry, { cache: 'no-store' });
}

export function listTopicCards(topic: string) {
  return apiFetch<PublishedCard[]>('/physician/publications?topic=' + encodeURIComponent(topic), {
    cache: 'no-store',
  });
}
