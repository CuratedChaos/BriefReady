export type ItemCategory =
  | 'Deliverable'
  | 'Feature'
  | 'Timeline'
  | 'Content'
  | 'Budget'
  | 'DefinitionOfDone';

export type ItemStatus = 'Confirmed' | 'Unclear' | 'Missing';
export type ConfidenceLevel = 'High' | 'Medium' | 'Low';
export type ProvenanceType =
  | 'source'
  | 'ai_suggestion'
  | 'user_provided'
  | 'scope_change';

export type AnalysisMode = 'ai_semantic' | 'local_fallback';
export type QuestionPriority = 'Conflict' | 'Blocker' | 'Clarifier';
export type ActiveTab = 'audit' | 'brief' | 'questions' | 'diff';

export interface BriefMeta {
  readonly sourceText: string;
  readonly sourceHash: string;
  mode: AnalysisMode;
  analyzedAt: string;
  fallbackReason?: string | null;
}

export interface BriefItem {
  id: string;
  category: ItemCategory;
  label: string;
  status: ItemStatus;
  confidence: ConfidenceLevel;
  provenance: ProvenanceType;
  quote: string | null;
  contextBefore: string | null;
  contextAfter: string | null;
  startOffset: number | null;
  endOffset: number | null;
  reason: string;
}

export interface ConflictStatement {
  quote: string | null;
  startOffset: number | null;
  endOffset: number | null;
}

export interface Conflict {
  id: string;
  category: ItemCategory;
  summary: string;
  statements: [ConflictStatement, ConflictStatement];
  questionId: string;
}

export interface ClientQuestion {
  id: string;
  priority: QuestionPriority;
  linkedId: string | null;
  text: string;
  selected: boolean;
}

export interface EditableBriefField {
  id: string;
  label: string;
  value: string;
  isResolved: boolean;
  provenance: ProvenanceType;
  scopeNote: string | null;
}

export interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
  isResolved: boolean;
  provenance: ProvenanceType;
  linkedItemId: string | null;
  scopeNote: string | null;
}

export interface BriefDocument {
  meta: BriefMeta;
  items: BriefItem[];
  conflicts: Conflict[];
  questions: ClientQuestion[];
  briefFields: EditableBriefField[];
  checklist: ChecklistItem[];
}

export interface HighlightRange {
  startOffset: number;
  endOffset: number;
  kind: 'Confirmed' | 'Unclear' | 'Conflict';
  id: string;
}

/** Raw payload returned by /api/analyze before local JS offset verification */
export interface RawLLMExtractionItem {
  category: ItemCategory;
  label: string;
  status: ItemStatus;
  confidence: ConfidenceLevel;
  quote: string | null;
  contextBefore: string | null;
  contextAfter: string | null;
  reason: string;
}

export interface RawLLMConflict {
  category: ItemCategory;
  summary: string;
  statementA: {
    quote: string;
    contextBefore: string | null;
    contextAfter: string | null;
  };
  statementB: {
    quote: string;
    contextBefore: string | null;
    contextAfter: string | null;
  };
  question: string;
}

export interface RawLLMQuestion {
  priority: QuestionPriority;
  text: string;
}

export interface RawLLMPayload {
  items: RawLLMExtractionItem[];
  conflicts: RawLLMConflict[];
  questions: RawLLMQuestion[];
  briefObjective?: string;
}