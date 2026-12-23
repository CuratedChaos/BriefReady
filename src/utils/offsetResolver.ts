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

interface CachedBuffers {
  exact: NormalizedBuffer;
  lower: NormalizedBuffer;
}

const COMBINING_MARK_RE = /\p{M}/u;
const WHITESPACE_RE = /^\s$/u;
const WORD_CHAR_RE = /[\p{L}\p{N}]/u;

const HEDGED_CLAUSE_RE =
  /\b(maybe|might|possibly|probably|hopefully|tentative|tbd|if possible|if budget allows|not sure|to be decided|pending confirmation)\b/i;

const VALID_CATEGORIES: Set<ItemCategory> = new Set([
  'Deliverable',
  'Feature',
  'Timeline',
  'Content',
  'Budget',
  'DefinitionOfDone',
]);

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

function buildCachedBuffers(sourceText: string): CachedBuffers {
  return {
    exact: buildNormalizedBuffer(sourceText, false),
    lower: buildNormalizedBuffer(sourceText, true),
  };
}

function normalizeQuery(query: string, lower: boolean): string {
  const collapsed = normalizeTypography(query.trim()).replace(/\s+/g, ' ');
  return lower ? collapsed.toLowerCase() : collapsed;
}

function findAllOccurrences(haystack: string, needle: string): number[] {
  if (!needle) return [];
  const positions: number[] = [];
  const needleStartsWord = WORD_CHAR_RE.test(
    String.fromCodePoint(needle.codePointAt(0)!)
  );
  const needleChars = Array.from(needle);
  const needleEndsWord = WORD_CHAR_RE.test(needleChars[needleChars.length - 1]);

  let idx = haystack.indexOf(needle);
  while (idx !== -1) {
    const end = idx + needle.length;
    const prevChar =
      idx > 0
        ? Array.from(haystack.slice(Math.max(0, idx - 2), idx)).pop() ?? ''
        : '';
    const nextChar =
      end < haystack.length
        ? String.fromCodePoint(haystack.codePointAt(end)!)
        : '';

    const leftOk = !needleStartsWord || !prevChar || !WORD_CHAR_RE.test(prevChar);
    const rightOk = !needleEndsWord || !nextChar || !WORD_CHAR_RE.test(nextChar);

    if (leftOk && rightOk) {
      positions.push(idx);
    }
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

function resolveQuoteWithBuffers(
  buffers: CachedBuffers,
  quote: string | null,
  contextBefore: string | null,
  contextAfter: string | null,
  usedSpans: Set<string> = new Set()
): OffsetMatch {
  if (!quote || !quote.trim()) {
    return {
      startOffset: null,
      endOffset: null,
      matched: false,
      ambiguous: false,
    };
  }

  const attempts: { lower: boolean; buffer: NormalizedBuffer }[] = [
    { lower: false, buffer: buffers.exact }, // Exact case first
    { lower: true, buffer: buffers.lower }, // Case-insensitive fallback
  ];

  for (const { lower, buffer } of attempts) {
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
    const tied = scored.length > 1 && scored[1].score === best.score;

    usedSpans.add(best.spanKey);
    return {
      startOffset: best.startOffset,
      endOffset: best.endOffset,
      matched: true,
      ambiguous: tied,
    };
  }

  return {
    startOffset: null,
    endOffset: null,
    matched: false,
    ambiguous: false,
  };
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
    return {
      startOffset: null,
      endOffset: null,
      matched: false,
      ambiguous: false,
    };
  }
  return resolveQuoteWithBuffers(
    buildCachedBuffers(sourceText),
    quote,
    contextBefore,
    contextAfter,
    usedSpans
  );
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

  const clauseBreakBefore =
    /(?:[!?;\n]|\.(?!\d)|\b(?:but|however|although|whereas|except)\b)/gi;
  let clauseStart = 0;
  let m: RegExpExecArray | null;
  while ((m = clauseBreakBefore.exec(before)) !== null) {
    clauseStart = m.index + m[0].length;
  }

  const clauseBreakAfter =
    /(?:[!?;\n]|\.(?!\d)|\b(?:but|however|although|whereas|except)\b)/i;
  const afterMatch = clauseBreakAfter.exec(after);
  const clauseEnd = afterMatch ? endOffset + afterMatch.index : sourceText.length;

  return sourceText.slice(clauseStart, clauseEnd).trim();
}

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
 * - Unverified Confirmed/Unclear quotes are NEVER allowed to remain Confirmed/Unclear.
 * - Ambiguous repeated matches lower confidence from High to Medium (independent of status).
 */
export function validateAndResolveItems(
  sourceText: string,
  rawItems: RawLLMExtractionItem[]
): BriefItem[] {
  const buffers = buildCachedBuffers(sourceText);
  const usedSpans = new Set<string>();

  return rawItems.map((raw, idx) => {
    const category: ItemCategory = VALID_CATEGORIES.has(raw.category)
      ? raw.category
      : 'Deliverable';
    const rawStatus =
      raw.status === 'Confirmed' ||
      raw.status === 'Unclear' ||
      raw.status === 'Missing'
        ? raw.status
        : 'Unclear';
    const rawConfidence =
      raw.confidence === 'High' ||
      raw.confidence === 'Medium' ||
      raw.confidence === 'Low'
        ? raw.confidence
        : 'Medium';
    const label =
      typeof raw.label === 'string' && raw.label.trim()
        ? raw.label.trim()
        : `${category} (${rawStatus.toLowerCase()})`;
    const baseReason = typeof raw.reason === 'string' ? raw.reason.trim() : '';

    if (rawStatus === 'Missing' || !raw.quote || !raw.quote.trim()) {
      const downgraded = rawStatus !== 'Missing';
      return {
        id: `item-${idx + 1}`,
        category,
        label,
        status: 'Missing',
        confidence: downgraded ? 'Low' : rawConfidence,
        provenance: 'source',
        quote: null,
        contextBefore: null,
        contextAfter: null,
        startOffset: null,
        endOffset: null,
        reason: downgraded
          ? `${baseReason ? `${baseReason} ` : ''}(Downgraded from "${rawStatus}": no verifiable quote found in source.)`
          : baseReason || `No explicit ${category.toLowerCase()} detail found in source request.`,
      };
    }

    const match = resolveQuoteWithBuffers(
      buffers,
      raw.quote,
      raw.contextBefore,
      raw.contextAfter,
      usedSpans
    );

    if (!match.matched || match.startOffset === null || match.endOffset === null) {
      return {
        id: `item-${idx + 1}`,
        category,
        label,
        status: 'Missing',
        confidence: 'Low',
        provenance: 'source',
        quote: null,
        contextBefore: null,
        contextAfter: null,
        startOffset: null,
        endOffset: null,
        reason: `Quote could not be verified verbatim in source request; downgraded from "${rawStatus}".`,
      };
    }

    const exactSlice = sourceText.slice(match.startOffset, match.endOffset);
    const clause = getContainingClause(
      sourceText,
      match.startOffset,
      match.endOffset
    );
    const hedgedInClause = HEDGED_CLAUSE_RE.test(clause);

    let finalStatus = rawStatus;
    let finalConfidence =
      match.ambiguous && rawConfidence === 'High' ? 'Medium' : rawConfidence;
    let reason = baseReason;

    if (finalStatus === 'Confirmed' && hedgedInClause) {
      finalStatus = 'Unclear';
      finalConfidence = finalConfidence === 'High' ? 'Medium' : finalConfidence;
      reason = `${reason ? `${reason} ` : ''}(Flagged Unclear: conditional or uncertain phrasing in the same clause.)`;
    }

    return {
      id: `item-${idx + 1}`,
      category,
      label,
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
): {
  conflicts: Conflict[];
  conflictQuestions: { linkedId: string; text: string }[];
} {
  const buffers = buildCachedBuffers(sourceText);
  const conflicts: Conflict[] = [];
  const conflictQuestions: { linkedId: string; text: string }[] = [];

  for (const raw of rawConflicts) {
    if (!raw || typeof raw !== 'object') continue;

    const used = new Set<string>();
    const matchA = resolveQuoteWithBuffers(
      buffers,
      raw.statementA?.quote ?? null,
      raw.statementA?.contextBefore ?? null,
      raw.statementA?.contextAfter ?? null,
      used
    );
    const matchB = resolveQuoteWithBuffers(
      buffers,
      raw.statementB?.quote ?? null,
      raw.statementB?.contextBefore ?? null,
      raw.statementB?.contextAfter ?? null,
      used
    );

    // Enforce "No Evidence, No Fact": both sides must verify verbatim and cannot point to the exact same span.
    if (
      !matchA.matched ||
      !matchB.matched ||
      matchA.startOffset === null ||
      matchA.endOffset === null ||
      matchB.startOffset === null ||
      matchB.endOffset === null ||
      (matchA.startOffset === matchB.startOffset &&
        matchA.endOffset === matchB.endOffset)
    ) {
      continue;
    }

    const seq = conflicts.length + 1;
    const id = `conflict-${seq}`;
    const qId = `q-conflict-${seq}`;
    const category: ItemCategory = VALID_CATEGORIES.has(raw.category)
      ? raw.category
      : 'Deliverable';
    const summary =
      typeof raw.summary === 'string' && raw.summary.trim()
        ? raw.summary.trim()
        : `Conflicting ${category.toLowerCase()} requirements`;
    const question =
      typeof raw.question === 'string' && raw.question.trim()
        ? raw.question.trim()
        : `Please clarify how to resolve: ${summary}`;

    conflicts.push({
      id,
      category,
      summary,
      statements: [
        {
          quote: sourceText.slice(matchA.startOffset, matchA.endOffset),
          startOffset: matchA.startOffset,
          endOffset: matchA.endOffset,
        },
        {
          quote: sourceText.slice(matchB.startOffset, matchB.endOffset),
          startOffset: matchB.startOffset,
          endOffset: matchB.endOffset,
        },
      ],
      questionId: qId,
    });

    conflictQuestions.push({
      linkedId: id,
      text: question,
    });
  }

  return { conflicts, conflictQuestions };
}