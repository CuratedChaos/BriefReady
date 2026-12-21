import type {
  BriefItem,
  Conflict,
  ItemCategory,
  RawLLMConflict,
  RawLLMExtractionItem,
} from '../types/brief';

interface IndexSpan {
  start: number;
  end: number;
}

interface NormalizedBuffer {
  text: string;
  map: IndexSpan[];
}

const COMBINING_MARK_RE = /\p{M}/u;
const WHITESPACE_RE = /^\s$/u;

/** Standardize curly quotes and dashes 1-to-1 before NFC matching */
function normalizeTypography(input: string): string {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .normalize('NFC');
}

/**
 * Builds a transient normalized matching buffer while mapping EVERY emitted
 * UTF-16 code unit back to its exact original [start, end) range in sourceText.
 * Never mutates the original sourceText.
 */
function buildNormalizedBuffer(source: string, lower: boolean): NormalizedBuffer {
  let text = '';
  const map: IndexSpan[] = [];
  let cursor = 0;
  let inWhitespace = false;

  while (cursor < source.length) {
    const cp = source.codePointAt(cursor)!;
    const len = cp > 0xffff ? 2 : 1;
    const unitStart = cursor;
    let unitEnd = cursor + len;
    let unit = source.slice(unitStart, unitEnd);
    cursor = unitEnd;

    // Attach trailing combining marks (\p{M}) to their base code point
    while (cursor < source.length) {
      const nextCp = source.codePointAt(cursor)!;
      const nextLen = nextCp > 0xffff ? 2 : 1;
      const nextChar = source.slice(cursor, cursor + nextLen);
      if (COMBINING_MARK_RE.test(nextChar)) {
        unit += nextChar;
        unitEnd += nextLen;
        cursor += nextLen;
      } else {
        break;
      }
    }

    if (WHITESPACE_RE.test(unit)) {
      if (inWhitespace && map.length > 0) {
        map[map.length - 1].end = unitEnd;
      } else {
        text += ' ';
        map.push({ start: unitStart, end: unitEnd });
        inWhitespace = true;
      }
      continue;
    }

    inWhitespace = false;
    let normUnit = normalizeTypography(unit);
    if (lower) {
      normUnit = normUnit.toLowerCase();
    }

    for (let i = 0; i < normUnit.length; i++) {
      text += normUnit[i];
      map.push({ start: unitStart, end: unitEnd });
    }
  }

  return { text, map };
}

function normalizeQuery(query: string, lower: boolean): string {
  const collapsed = normalizeTypography(query.trim()).replace(/\s+/g, ' ');
  return lower ? collapsed.toLowerCase() : collapsed;
}

function findAllOccurrences(haystack: string, needle: string): number[] {
  if (!needle) return [];
  const positions: number[] = [];
  let idx = haystack.indexOf(needle);
  while (idx !== -1) {
    positions.push(idx);
    idx = haystack.indexOf(needle, idx + 1);
  }
  return positions;
}

export interface OffsetMatch {
  startOffset: number | null;
  endOffset: number | null;
  matched: boolean;
  ambiguous: boolean;
}

/**
 * Resolves a quote locally in JavaScript using UTF-16 code-unit indices.
 * Disambiguates repeated quotes with contextBefore/contextAfter and used spans.
 */
export function resolveQuoteOffset(
  sourceText: string,
  quote: string | null,
  contextBefore: string | null,
  contextAfter: string | null,
  usedSpans: Set<string> = new Set()
): OffsetMatch {
  if (!quote || !quote.trim()) {
    return { startOffset: null, endOffset: null, matched: false, ambiguous: false };
  }

  const attempts: boolean[] = [false, true]; // Exact case first, then case-insensitive

  for (const lower of attempts) {
    const buffer = buildNormalizedBuffer(sourceText, lower);
    const needle = normalizeQuery(quote, lower);
    const matches = findAllOccurrences(buffer.text, needle);

    if (matches.length === 0) continue;

    const ctxBefore = contextBefore ? normalizeQuery(contextBefore, lower) : '';
    const ctxAfter = contextAfter ? normalizeQuery(contextAfter, lower) : '';

    const scored = matches.map((pos) => {
      const endPos = pos + needle.length - 1;
      const startOffset = buffer.map[pos].start;
      const endOffset = buffer.map[endPos].end;
      const spanKey = `${startOffset}:${endOffset}`;

      let score = 0;
      if (ctxBefore) {
        const beforeSlice = buffer.text.slice(Math.max(0, pos - 40), pos);
        if (beforeSlice.includes(ctxBefore)) score += 3;
      }
      if (ctxAfter) {
        const afterSlice = buffer.text.slice(
          pos + needle.length,
          pos + needle.length + 40
        );
        if (afterSlice.includes(ctxAfter)) score += 3;
      }
      if (!usedSpans.has(spanKey)) score += 1;

      return { startOffset, endOffset, score, spanKey };
    });

    scored.sort((a, b) => b.score - a.score || a.startOffset - b.startOffset);
    const best = scored[0];
    const tied =
      scored.length > 1 &&
      scored[1].score === best.score &&
      best.score <= 1;

    usedSpans.add(best.spanKey);
    return {
      startOffset: best.startOffset,
      endOffset: best.endOffset,
      matched: true,
      ambiguous: tied,
    };
  }

  return { startOffset: null, endOffset: null, matched: false, ambiguous: false };
}

/**
 * Extracts only the local clause around [startOffset, endOffset) so unrelated
 * sentences with "not" or "maybe" cannot leak across requirement boundaries.
 */
export function getContainingClause(
  sourceText: string,
  startOffset: number,
  endOffset: number
): string {
  const before = sourceText.slice(0, startOffset);
  const after = sourceText.slice(endOffset);

  const clauseBreakBefore = /[.!?;\n]|\b(?:but|however|although|whereas|except)\b/gi;
  let clauseStart = 0;
  let m: RegExpExecArray | null;
  while ((m = clauseBreakBefore.exec(before)) !== null) {
    clauseStart = m.index + m[0].length;
  }

  const clauseBreakAfter = /[.!?;\n]|\b(?:but|however|although|whereas|except)\b/i;
  const afterMatch = clauseBreakAfter.exec(after);
  const clauseEnd = afterMatch ? endOffset + afterMatch.index : sourceText.length;

  return sourceText.slice(clauseStart, clauseEnd).trim();
}

const VALID_CATEGORIES: Set<ItemCategory> = new Set([
  'Deliverable',
  'Feature',
  'Timeline',
  'Content',
  'Budget',
  'DefinitionOfDone',
]);

/** Lightweight deterministic FNV-1a hex fingerprint for immutable source tracking */
export function computeSourceHash(sourceText: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < sourceText.length; i++) {
    hash ^= sourceText.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fnv1a-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Verifies every LLM-returned item locally.
 * - Unverified Confirmed/Unclear quotes are NEVER allowed to remain Confirmed.
 * - Ambiguous repeated matches lower confidence to Medium (independent of status).
 */
export function validateAndResolveItems(
  sourceText: string,
  rawItems: RawLLMExtractionItem[]
): BriefItem[] {
  const usedSpans = new Set<string>();

  return rawItems.map((raw, idx) => {
    const category: ItemCategory = VALID_CATEGORIES.has(raw.category)
      ? raw.category
      : 'Deliverable';

    if (raw.status === 'Missing' || !raw.quote) {
      return {
        id: `item-${idx + 1}`,
        category,
        label: raw.label || `${category} (missing)`,
        status: raw.status === 'Confirmed' ? 'Missing' : raw.status,
        confidence: raw.status === 'Confirmed' ? 'Low' : raw.confidence,
        provenance: 'source',
        quote: null,
        contextBefore: null,
        contextAfter: null,
        startOffset: null,
        endOffset: null,
        reason:
          raw.status === 'Confirmed'
            ? `${raw.reason} (Downgraded: no verifiable quote found in source.)`
            : raw.reason,
      };
    }

    const match = resolveQuoteOffset(
      sourceText,
      raw.quote,
      raw.contextBefore,
      raw.contextAfter,
      usedSpans
    );

    if (!match.matched || match.startOffset === null || match.endOffset === null) {
      return {
        id: `item-${idx + 1}`,
        category,
        label: raw.label,
        status: 'Missing',
        confidence: 'Low',
        provenance: 'source',
        quote: null,
        contextBefore: null,
        contextAfter: null,
        startOffset: null,
        endOffset: null,
        reason: `Quote could not be verified verbatim in source request; downgraded from "${raw.status}".`,
      };
    }

    const exactSlice = sourceText.slice(match.startOffset, match.endOffset);
    const clause = getContainingClause(sourceText, match.startOffset, match.endOffset);
    const hedgedInClause = /\b(maybe|might|possibly|probably|hopefully|if budget allows|not sure)\b/i.test(
      clause
    );

    let finalStatus = raw.status;
    let finalConfidence = match.ambiguous ? 'Medium' : raw.confidence;
    let reason = raw.reason;

    if (finalStatus === 'Confirmed' && hedgedInClause) {
      finalStatus = 'Unclear';
      finalConfidence = 'Medium';
      reason = `${reason} (Flagged Unclear: conditional or uncertain phrasing in the same clause.)`;
    }

    return {
      id: `item-${idx + 1}`,
      category,
      label: raw.label,
      status: finalStatus,
      confidence: finalConfidence,
      provenance: 'source',
      quote: exactSlice,
      contextBefore: raw.contextBefore ?? null,
      contextAfter: raw.contextAfter ?? null,
      startOffset: match.startOffset,
      endOffset: match.endOffset,
      reason,
    };
  });
}

export function validateAndResolveConflicts(
  sourceText: string,
  rawConflicts: RawLLMConflict[]
): { conflicts: Conflict[]; conflictQuestions: { linkedId: string; text: string }[] } {
  const conflicts: Conflict[] = [];
  const conflictQuestions: { linkedId: string; text: string }[] = [];

  rawConflicts.forEach((raw, idx) => {
    const used = new Set<string>();
    const matchA = resolveQuoteOffset(
      sourceText,
      raw.statementA?.quote ?? null,
      raw.statementA?.contextBefore ?? null,
      raw.statementA?.contextAfter ?? null,
      used
    );
    const matchB = resolveQuoteOffset(
      sourceText,
      raw.statementB?.quote ?? null,
      raw.statementB?.contextBefore ?? null,
      raw.statementB?.contextAfter ?? null,
      used
    );

    if (!matchA.matched && !matchB.matched) return;

    const id = `conflict-${idx + 1}`;
    const qId = `q-conflict-${idx + 1}`;
    const category: ItemCategory = VALID_CATEGORIES.has(raw.category)
      ? raw.category
      : 'Deliverable';

    conflicts.push({
      id,
      category,
      summary: raw.summary,
      statements: [
        {
          quote:
            matchA.startOffset !== null && matchA.endOffset !== null
              ? sourceText.slice(matchA.startOffset, matchA.endOffset)
              : null,
          startOffset: matchA.startOffset,
          endOffset: matchA.endOffset,
        },
        {
          quote:
            matchB.startOffset !== null && matchB.endOffset !== null
              ? sourceText.slice(matchB.startOffset, matchB.endOffset)
              : null,
          startOffset: matchB.startOffset,
          endOffset: matchB.endOffset,
        },
      ],
      questionId: qId,
    });

    conflictQuestions.push({
      linkedId: id,
      text: raw.question,
    });
  });

  return { conflicts, conflictQuestions };
}