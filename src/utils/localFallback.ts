import type {
  BriefDocument,
  BriefItem,
  ChecklistItem,
  ClientQuestion,
  Conflict,
  EditableBriefField,
  ItemCategory,
} from '../types/brief';
import {
  computeSourceHash,
  getContainingClause,
  resolveQuoteOffset,
} from './offsetResolver';

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
};

function parseQty(token: string): number | null {
  const lower = token.toLowerCase();
  if (/^\d+$/.test(lower)) return Number(lower);
  return NUMBER_WORDS[lower] ?? null;
}

const VAGUE_TERMS: { term: string; category: ItemCategory; why: string }[] = [
  { term: 'modern', category: 'Deliverable', why: 'Subjective visual style; needs reference sites or brand guidelines.' },
  { term: 'clean', category: 'Deliverable', why: 'Subjective design preference; clarify layout expectations.' },
  { term: 'simple', category: 'Deliverable', why: 'Unclear complexity boundary; specify exact pages and features.' },
  { term: 'minimal', category: 'Deliverable', why: 'Subjective visual scope; share examples.' },
  { term: 'professional', category: 'Deliverable', why: 'Subjective tone/style expectation.' },
  { term: 'user-friendly', category: 'Feature', why: 'Unmeasurable usability term; define concrete user flows.' },
  { term: 'scalable', category: 'Feature', why: 'No expected user volume or technical target specified.' },
  { term: 'quickly', category: 'Timeline', why: 'No calendar deadline or milestone date specified.' },
  { term: 'asap', category: 'Timeline', why: 'Urgent wording without a concrete due date.' },
  { term: 'soon', category: 'Timeline', why: 'No target completion date defined.' },
  { term: 'urgent', category: 'Timeline', why: 'Priority stated without an exact delivery date.' },
  { term: 'fast', category: 'Timeline', why: 'No measurable deadline or performance target.' },
];

const REVISION_RE =
  /\b(actually|instead|scratch that|change it to|updated to|ignore my earlier|revised to)\b/i;
const SUBSET_RE = /\b(of which|out of those|including|specifically)\b/i;

function makeItem(
  sourceText: string,
  id: string,
  category: ItemCategory,
  label: string,
  status: BriefItem['status'],
  confidence: BriefItem['confidence'],
  quote: string | null,
  reason: string,
  usedSpans: Set<string>
): BriefItem {
  if (!quote) {
    return {
      id,
      category,
      label,
      status,
      confidence,
      provenance: 'source',
      quote: null,
      contextBefore: null,
      contextAfter: null,
      startOffset: null,
      endOffset: null,
      reason,
    };
  }

  const resolved = resolveQuoteOffset(sourceText, quote, null, null, usedSpans);
  if (!resolved.matched || resolved.startOffset === null || resolved.endOffset === null) {
    return {
      id,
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
      reason,
    };
  }

  return {
    id,
    category,
    label,
    status,
    confidence: resolved.ambiguous ? 'Medium' : confidence,
    provenance: 'source',
    quote: sourceText.slice(resolved.startOffset, resolved.endOffset),
    contextBefore: null,
    contextAfter: null,
    startOffset: resolved.startOffset,
    endOffset: resolved.endOffset,
    reason,
  };
}

/**
 * Honest, deterministic rule-based parser used when offline or when the AI proxy
 * is unavailable. Extracts explicit facts and flags vague terms only.
 */
export function runLocalFallback(
  sourceText: string,
  fallbackReason?: string | null
): BriefDocument {
  const items: BriefItem[] = [];
  const conflicts: Conflict[] = [];
  const questions: ClientQuestion[] = [];
  const usedSpans = new Set<string>();
  let itemIdx = 1;

  // 1. Deliverables
  const delivMatch = sourceText.match(
    /\b((?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[\s-]+page\s+(?:marketing\s+|portfolio\s+|business\s+)?website|landing page|web app(?:lication)?|mobile app|e-?commerce store|website|portfolio|dashboard)\b/i
  );
  if (delivMatch) {
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'Deliverable',
        `Primary deliverable: ${delivMatch[1]}`,
        'Confirmed',
        'High',
        delivMatch[1],
        'Explicit deliverable phrase detected (local rule match).',
        usedSpans
      )
    );
  } else {
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'Deliverable',
        'Primary deliverable',
        'Missing',
        'Medium',
        null,
        'No standard deliverable keyword matched locally; review manually.',
        usedSpans
      )
    );
  }

  // 2. Contradiction check on page counts (skips revisions & subsets)
  const pageMatches: { quote: string; value: number; start: number; end: number }[] = [];
  const pageRe =
    /(?:(?:max(?:imum)?(?:\s+of)?|up\s+to|at\s+most)\s+)?(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)[\s-]+pages?(?:\s+website|\s+site)?/gi;
  let pm: RegExpExecArray | null;
  while ((pm = pageRe.exec(sourceText)) !== null) {
    const qty = parseQty(pm[1]);
    if (qty === null) continue;
    const afterSnippet = sourceText.slice(pm.index + pm[0].length, pm.index + pm[0].length + 25);
    const clause = getContainingClause(sourceText, pm.index, pm.index + pm[0].length);
    if (SUBSET_RE.test(afterSnippet) || REVISION_RE.test(clause)) continue;
    pageMatches.push({
      quote: pm[0],
      value: qty,
      start: pm.index,
      end: pm.index + pm[0].length,
    });
  }
  const uniqueCounts = Array.from(new Set(pageMatches.map((m) => m.value)));
  if (uniqueCounts.length >= 2) {
    const first = pageMatches[0];
    const second = pageMatches.find((m) => m.value !== first.value)!;
    const conflictId = 'conflict-1';
    const qId = 'q-conflict-1';
    conflicts.push({
      id: conflictId,
      category: 'Deliverable',
      summary: `Conflicting page counts stated (${first.value} vs. ${second.value}) without an explicit revision.`,
      statements: [
        { quote: first.quote, startOffset: first.start, endOffset: first.end },
        { quote: second.quote, startOffset: second.start, endOffset: second.end },
      ],
      questionId: qId,
    });
    questions.push({
      id: qId,
      priority: 'Conflict',
      linkedId: conflictId,
      text: `You mentioned "${first.quote}" and "${second.quote}"—which page limit should we plan for?`,
      selected: true,
    });
  }

  // 3. Features
  const featMatches = Array.from(
    sourceText.matchAll(
      /\b(contact form|login|authentication|payments?|checkout|cms|blog|booking|search|mobile-responsive(?: layout)?|dark mode|analytics)\b/gi
    )
  );
  if (featMatches.length > 0) {
    const seen = new Set<string>();
    for (const fm of featMatches) {
      const key = fm[1].toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      items.push(
        makeItem(
          sourceText,
          `item-${itemIdx++}`,
          'Feature',
          `Feature: ${fm[1]}`,
          'Confirmed',
          'Medium',
          fm[1],
          'Feature keyword matched directly in request.',
          usedSpans
        )
      );
    }
  } else {
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'Feature',
        'Specific features & pages',
        'Missing',
        'High',
        null,
        'No specific functional features (forms, CMS, auth, etc.) were mentioned.',
        usedSpans
      )
    );
  }

  // 4. Vague terms lexicon scan
  for (const v of VAGUE_TERMS) {
    const re = new RegExp(`\\b${v.term}\\b`, 'i');
    const match = sourceText.match(re);
    if (match) {
      items.push(
        makeItem(
          sourceText,
          `item-${itemIdx++}`,
          v.category,
          `Vague term: "${v.term}"`,
          'Unclear',
          'High',
          match[0],
          v.why,
          usedSpans
        )
      );
    }
  }

  // 5. Explicit Timeline
  const dateMatch = sourceText.match(
    /\b((?:launch date is |by |before |due )?(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:,?\s*\d{4})?|\d+\s+(?:days?|weeks?|months?)))\b/i
  );
  if (dateMatch) {
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'Timeline',
        'Stated timeline / target date',
        'Confirmed',
        'High',
        dateMatch[1],
        'Explicit date or duration found in request.',
        usedSpans
      )
    );
  } else if (!items.some((i) => i.category === 'Timeline')) {
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'Timeline',
        'Target deadline',
        'Missing',
        'High',
        null,
        'No target launch date or timeline duration mentioned.',
        usedSpans
      )
    );
  }

  // 6. Content & Assets
  const contentMatch = sourceText.match(
    /([^.!?\n]*\b(copy|logo|content|images?|assets?|text)\b[^.!?\n]*)/i
  );
  if (contentMatch) {
    const clause = contentMatch[1].trim();
    const isUnsettled = /\b(later|not .* yet|tbd|soon|maybe|pending)\b/i.test(clause);
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'Content',
        isUnsettled ? 'Content / assets pending' : 'Content & asset ownership',
        isUnsettled ? 'Unclear' : 'Confirmed',
        'Medium',
        clause,
        isUnsettled
          ? 'Assets or copy are mentioned as pending or unavailable; delivery dates unclear.'
          : 'Content/asset ownership statement detected; verify exact handoff items.',
        usedSpans
      )
    );
  } else {
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'Content',
        'Content & asset ownership',
        'Missing',
        'High',
        null,
        'No mention of who provides copy, images, or branding assets.',
        usedSpans
      )
    );
  }

  // 7. Budget
  const budgetMatch = sourceText.match(
    /((?:budget\s+is\s+)?(?:₹|rs\.?|\$|usd|inr|€)\s?\d[\d,]*(?:\.\d+)?(?:\s*[kK])?)/i
  );
  if (budgetMatch) {
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'Budget',
        'Stated budget',
        'Confirmed',
        'High',
        budgetMatch[1],
        'Explicit currency amount found in request.',
        usedSpans
      )
    );
  } else {
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'Budget',
        'Project budget',
        'Missing',
        'High',
        null,
        'No budget, rate, or spending ceiling is mentioned in the request.',
        usedSpans
      )
    );
  }

  // 8. Definition of Done
  const dodMatch = sourceText.match(
    /([^.!?\n]*\b(done means|deployed to|handover|sign-?off|hosting|verified on)\b[^.!?\n]*)/i
  );
  if (dodMatch) {
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'DefinitionOfDone',
        'Definition of done',
        'Confirmed',
        'Medium',
        dodMatch[1].trim(),
        'Completion or deployment expectation stated in request.',
        usedSpans
      )
    );
  } else {
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'DefinitionOfDone',
        'Definition of done & handover',
        'Missing',
        'High',
        null,
        'No sign-off criteria, hosting responsibility, or device targets stated.',
        usedSpans
      )
    );
  }

  // Generate prioritized Client Questions for unresolved items
  const hasTimelineIssue = items.some(
    (i) => i.category === 'Timeline' && i.status !== 'Confirmed'
  );
  if (hasTimelineIssue) {
    questions.push({
      id: `q-${questions.length + 1}`,
      priority: 'Blocker',
      linkedId: items.find((i) => i.category === 'Timeline')?.id ?? null,
      text: 'What is your exact target launch date or milestone timeframe?',
      selected: true,
    });
  }

  if (items.some((i) => i.category === 'Feature' && i.status === 'Missing')) {
    questions.push({
      id: `q-${questions.length + 1}`,
      priority: 'Blocker',
      linkedId: items.find((i) => i.category === 'Feature')?.id ?? null,
      text: 'Which specific pages and features are required (e.g., contact form, CMS, booking, payments)?',
      selected: true,
    });
  }

  if (items.some((i) => i.category === 'Content' && i.status !== 'Confirmed')) {
    questions.push({
      id: `q-${questions.length + 1}`,
      priority: 'Blocker',
      linkedId: items.find((i) => i.category === 'Content')?.id ?? null,
      text: 'Who will provide the copy, images, and brand assets, and when will they be ready?',
      selected: true,
    });
  }

  if (items.some((i) => i.label.includes('"modern"'))) {
    questions.push({
      id: `q-${questions.length + 1}`,
      priority: 'Clarifier',
      linkedId: items.find((i) => i.label.includes('"modern"'))?.id ?? null,
      text: 'Could you share 2–3 reference sites showing the visual style you have in mind for "modern"?',
      selected: true,
    });
  }

  if (items.some((i) => i.category === 'Budget' && i.status === 'Missing')) {
    questions.push({
      id: `q-${questions.length + 1}`,
      priority: 'Clarifier',
      linkedId: items.find((i) => i.category === 'Budget')?.id ?? null,
      text: 'Do you have a target budget range for this project?',
      selected: false,
    });
  }

  if (items.some((i) => i.category === 'DefinitionOfDone' && i.status === 'Missing')) {
    questions.push({
      id: `q-${questions.length + 1}`,
      priority: 'Clarifier',
      linkedId: items.find((i) => i.category === 'DefinitionOfDone')?.id ?? null,
      text: 'What does "done" look like (e.g., live on your domain, mobile-responsive QA, handover guide)?',
      selected: true,
    });
  }

  // Build Editable Brief fields strictly from Confirmed quotes (else To be confirmed)
  const confirmedBy = (cat: ItemCategory) =>
    items
      .filter((i) => i.category === cat && i.status === 'Confirmed' && i.quote)
      .map((i) => i.quote as string);

  const obj = confirmedBy('Deliverable');
  const feats = confirmedBy('Feature');
  const time = confirmedBy('Timeline');
  const content = confirmedBy('Content');
  const budget = confirmedBy('Budget');
  const dod = confirmedBy('DefinitionOfDone');

  const briefFields: EditableBriefField[] = [
    {
      id: 'field-objective',
      label: 'Objective & Deliverable',
      value: obj.length > 0 ? obj.join('; ') : 'To be confirmed',
      isResolved: obj.length > 0 && conflicts.length === 0,
      provenance: 'source',
      scopeNote: null,
    },
    {
      id: 'field-features',
      label: 'Features & Scope',
      value: feats.length > 0 ? feats.join(', ') : 'To be confirmed',
      isResolved: feats.length > 0,
      provenance: 'source',
      scopeNote: null,
    },
    {
      id: 'field-timeline',
      label: 'Target Deadline',
      value: time.length > 0 ? time.join('; ') : 'To be confirmed',
      isResolved: time.length > 0,
      provenance: 'source',
      scopeNote: null,
    },
    {
      id: 'field-content',
      label: 'Content & Assets',
      value: content.length > 0 ? content.join('; ') : 'To be confirmed',
      isResolved: content.length > 0,
      provenance: 'source',
      scopeNote: null,
    },
    {
      id: 'field-budget',
      label: 'Budget / Constraints',
      value: budget.length > 0 ? budget.join('; ') : 'To be confirmed',
      isResolved: budget.length > 0,
      provenance: 'source',
      scopeNote: null,
    },
    {
      id: 'field-dod',
      label: 'Definition of Done',
      value: dod.length > 0 ? dod.join('; ') : 'To be confirmed',
      isResolved: dod.length > 0,
      provenance: 'source',
      scopeNote: null,
    },
  ];

  const checklist: ChecklistItem[] = [];
  if (conflicts.length > 0) {
    checklist.push({
      id: 'chk-conflict-1',
      text: 'Resolve conflicting page-count statements with client',
      completed: false,
      isResolved: false,
      provenance: 'source',
      linkedItemId: conflicts[0].id,
      scopeNote: null,
    });
  }
  for (const item of items) {
    if (item.status === 'Confirmed' && (item.category === 'Deliverable' || item.category === 'Feature')) {
      checklist.push({
        id: `chk-${checklist.length + 1}`,
        text: item.quote ?? item.label,
        completed: false,
        isResolved: true,
        provenance: 'source',
        linkedItemId: item.id,
        scopeNote: null,
      });
    }
  }
  if (items.some((i) => i.category === 'Content' && i.status !== 'Confirmed')) {
    checklist.push({
      id: `chk-${checklist.length + 1}`,
      text: 'Confirm content & asset ownership and delivery dates',
      completed: false,
      isResolved: false,
      provenance: 'source',
      linkedItemId: null,
      scopeNote: null,
    });
  }
  if (checklist.length === 0) {
    checklist.push({
      id: 'chk-empty',
      text: 'Confirm core deliverables and acceptance criteria',
      completed: false,
      isResolved: false,
      provenance: 'source',
      linkedItemId: null,
      scopeNote: null,
    });
  }

  return {
    meta: {
      sourceText,
      sourceHash: computeSourceHash(sourceText),
      mode: 'local_fallback',
      analyzedAt: new Date().toISOString(),
      fallbackReason: fallbackReason ?? null,
    },
    items,
    conflicts,
    questions,
    briefFields,
    checklist,
  };
}