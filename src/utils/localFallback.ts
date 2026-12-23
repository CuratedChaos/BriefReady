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

interface TextSpan {
  text: string;
  start: number;
  end: number;
}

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
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  ninety: 90,
};

const MONTHS: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

const REVISION_RE =
  /\b(actually|instead|scratch that|change it to|updated to|ignore my earlier|revised to|disregard the earlier|never mind)\b/i;
const SUBSET_RE = /\b(of which|out of those|including|specifically)\b/i;
const CONTRAST_SPLIT_RE = /\b(?:but|however|yet|although|while|whereas)\b/i;

const NEGATED_PREFIX_RE =
  /\b(?:no|without|don'?t\s+(?:need|want|include)|do\s+not\s+(?:need|want|include)|skip|drop|exclude|avoid|not\s+(?:using|adding|including)|neither|nor)\s+(?:a\s+|an\s+|the\s+|any\s+)?$/i;

const UNSETTLED_CLAUSE_RE =
  /\b(?:haven'?t|have\s+not|not(?:\s+yet)?|yet\s+to|still\s+(?:deciding|finalizing|picking|choosing|figuring\s+out)|tbd|to\s+be\s+(?:decided|determined|confirmed)|pending|undecided|later|not\s+(?:sure|ready|available)|no\s+(?:copy|logo|content|images?|photos?|assets?|sign[- ]?off|acceptance\s+criteria))\b/i;

function pickVariant(seed: string, variants: string[]): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return variants[hash % variants.length];
}

function parseQty(token: string): number | null {
  const lower = token.toLowerCase().trim();
  if (/^\d+$/.test(lower)) return Number(lower);
  return NUMBER_WORDS[lower] ?? null;
}

function toDays(amount: number, unit: string): number {
  const u = unit.toLowerCase();
  if (u.startsWith('week')) return amount * 7;
  if (u.startsWith('month')) return amount * 30;
  return amount;
}

function splitSentences(source: string): TextSpan[] {
  const out: TextSpan[] = [];
  let start = 0;
  const abbrevRe = /\b(?:rs|mr|mrs|ms|dr|etc|vs|no|e\.g|i\.e)$/i;

  const pushSlice = (s: number, e: number) => {
    const raw = source.slice(s, e);
    const leading = raw.search(/\S/);
    if (leading === -1) return;
    const trimmed = raw.trim();
    out.push({
      text: trimmed,
      start: s + leading,
      end: s + leading + trimmed.length,
    });
  };

  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    const next = source[i + 1] ?? '';
    const isLineBreak = ch === '\n' || ch === '\r';
    const isHardEnd = ch === '!' || ch === '?' || ch === ';';
    let isPeriodEnd = false;
    if (
      ch === '.' &&
      (next === ' ' || next === '\n' || next === '\r' || next === '\t' || next === '')
    ) {
      const before = source.slice(Math.max(0, i - 6), i);
      isPeriodEnd = !abbrevRe.test(before);
    }

    if (isLineBreak || isHardEnd || isPeriodEnd) {
      pushSlice(start, isHardEnd || isPeriodEnd ? i + 1 : i);
      start = i + 1;
    }
  }
  if (start < source.length) {
    pushSlice(start, source.length);
  }
  return out;
}

function splitContrastHalves(span: TextSpan): [TextSpan, TextSpan] | null {
  const m = CONTRAST_SPLIT_RE.exec(span.text);
  if (!m || m.index === undefined) return null;
  const leftRaw = span.text.slice(0, m.index).replace(/[,;\s]+$/, '').trim();
  const rightStartInText = m.index + m[0].length;
  const rightRawFull = span.text.slice(rightStartInText);
  const rightLeading = rightRawFull.search(/\S/);
  if (!leftRaw || rightLeading === -1) return null;
  const rightRaw = rightRawFull.trim();
  const leftLead = span.text.search(/\S/);
  return [
    {
      text: leftRaw,
      start: span.start + (leftLead >= 0 ? leftLead : 0),
      end: span.start + (leftLead >= 0 ? leftLead : 0) + leftRaw.length,
    },
    {
      text: rightRaw,
      start: span.start + rightStartInText + rightLeading,
      end: span.start + rightStartInText + rightLeading + rightRaw.length,
    },
  ];
}

function findRegexSpan(span: TextSpan, re: RegExp): TextSpan | null {
  const flags = re.flags.replace('g', '');
  const singleRe = new RegExp(re.source, flags);
  const m = singleRe.exec(span.text);
  if (!m || m.index === undefined) return null;
  return {
    text: m[0],
    start: span.start + m.index,
    end: span.start + m.index + m[0].length,
  };
}

function isNegatedBefore(text: string, matchStart: number): boolean {
  const before = text.slice(Math.max(0, matchStart - 28), matchStart);
  return NEGATED_PREFIX_RE.test(before);
}

function parseListTopics(rawList: string): string[] {
  const cleaned = rawList
    .replace(/,\s*(?:so|and\s+will|which\s+means|please)\b.*$/i, '')
    .replace(/[.!?;:]+$/, '')
    .replace(/\b(?:yet|still|so far|right now|at the moment|for now|later)\b/gi, '')
    .trim();
  if (!cleaned) return [];
  return cleaned
    .split(/\s*(?:,|\/|\band\b|\bor\b)\s*/i)
    .map((p) =>
      p
        .replace(/^(?:the|my|our|a|an|which|final|exact)\s+/i, '')
        .replace(/\s+to use$/i, '')
        .trim()
    )
    .filter((p) => p.length >= 3 && p.length <= 45);
}

function inferCategory(topic: string): ItemCategory {
  const t = topic.toLowerCase();
  if (/\b(budget|cost|price|pricing|rate|fee|spend)\b/.test(t)) return 'Budget';
  if (/\b(deadline|launch|date|timeline|schedule|milestone|release)\b/.test(t))
    return 'Timeline';
  if (
    /\b(brand|name|logo|tagline|copy|content|image|photo|video|asset|font|color|colour|palette|text|description)\b/.test(
      t
    )
  ) {
    return 'Content';
  }
  if (/\b(done|sign[- ]?off|handover|hosting|acceptance|criteria|qa|testing)\b/.test(t)) {
    return 'DefinitionOfDone';
  }
  if (
    /\b(payment|gateway|provider|processor|auth|login|api|cms|crm|email|shipping|courier|stack|platform|database|feature|integration|audience|categor)\b/.test(
      t
    )
  ) {
    return 'Feature';
  }
  return 'Deliverable';
}

function titleCase(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

interface VagueRule {
  key: string;
  pattern: RegExp;
  category: ItemCategory;
  reasons: string[];
}

const VAGUE_RULES: VagueRule[] = [
  {
    key: 'modern',
    pattern: /\bmodern(?:\s+(?:design|look|ui|layout|style|aesthetic|feel))?\b/i,
    category: 'Deliverable',
    reasons: [
      'Subjective visual style; ask for reference sites or moodboard links.',
      'Open to broad interpretation; share 2–3 examples of what feels current to you.',
    ],
  },
  {
    key: 'clean',
    pattern: /\bclean(?:\s+(?:design|look|ui|layout|interface))?\b/i,
    category: 'Deliverable',
    reasons: [
      'Visual taste varies widely; clarify density, spacing, and typography references.',
      'Subjective layout phrase; needs visual examples or a style guide.',
    ],
  },
  {
    key: 'unique',
    pattern:
      /\b(?:unique|one[- ]of[- ]a[- ]kind|bespoke|distinctive|original(?:\s+design|\s+concept)?)\b/i,
    category: 'Deliverable',
    reasons: [
      'Unmeasurable originality goal; clarify which elements must stand out from competitors.',
      'Subjective branding expectation; needs concrete differentiation criteria.',
    ],
  },
  {
    key: 'sleek',
    pattern:
      /\b(?:sleek|minimal(?:ist)?|stylish|trendy|polished|stunning|eye[- ]catching|premium|luxury|high[- ]end|world[- ]class|professional|attractive|cutting[- ]edge|innovative)\b/i,
    category: 'Deliverable',
    reasons: [
      'Aesthetic adjective without measurable criteria; attach visual benchmarks.',
      'Subjective design wording that needs concrete brand or UI references.',
    ],
  },
  {
    key: 'enterprise-security',
    pattern:
      /\b(?:enterprise[- ](?:level|grade)|bank[- ]grade|military[- ]grade|bulletproof|unhackable)(?:\s+(?:security|infrastructure|protection|compliance))?\b/i,
    category: 'Feature',
    reasons: [
      'No specific security standard named (e.g., OWASP, SSO, encryption, SOC 2, or PCI-DSS).',
      'Broad security claim with major cost/time impact; specify exact compliance requirements.',
    ],
  },
  {
    key: 'unlimited',
    pattern:
      /\b(?:unlimited|infinite)(?:\s+(?:product\s+listings?|products?|listings?|users?|storage|scale|traffic|bandwidth))?\b/i,
    category: 'Feature',
    reasons: [
      'No realistic peak volume defined; hosting, search, and DB architecture depend on expected scale.',
      'Open-ended capacity requirement; specify realistic launch and 12-month volume targets.',
    ],
  },
  {
    key: 'scalable',
    pattern:
      /\b(?:scalable|robust|high[- ]performance|future[- ]proof|blazing\s+fast|lightning\s+fast|zero\s+downtime)\b/i,
    category: 'Feature',
    reasons: [
      'Lacks numeric targets (concurrent users, response time, uptime SLA, or traffic forecast).',
      'Non-functional goal without measurable acceptance criteria.',
    ],
  },
  {
    key: 'usability',
    pattern: /\b(?:user[- ]friendly|intuitive|seamless|smooth|effortless|simple|easy\s+to\s+use)\b/i,
    category: 'Feature',
    reasons: [
      'Broad usability expectation; specify key user journeys and accessibility targets.',
      'Subjective UX phrasing; clarify exact workflows and device priorities.',
    ],
  },
  {
    key: 'ai-vague',
    pattern: /\bai[- ]?(?:powered|recommendations?|personalization|assistant|features?)\b/i,
    category: 'Feature',
    reasons: [
      'AI behavior is unspecified (rule-based tags, collaborative filtering, or external LLM API).',
      'Clarify expected data sources, accuracy bar, and ongoing API/model hosting costs.',
    ],
  },
  {
    key: 'urgency',
    pattern:
      /\b(?:quickly|asap|soon|urgent(?:ly)?|immediately|right\s+away|straight\s+away|rush|short\s+notice)\b/i,
    category: 'Timeline',
    reasons: [
      'Urgent wording without confirmed milestone dates or phased delivery priorities.',
      'Signals speed pressure; needs an explicit calendar deadline or MVP cutline.',
    ],
  },
];

const GUEST_ACCESS_RE =
  /\b(?:without\s+(?:creating|making|needing|requiring|registering|having)\s+(?:an?\s+)?(?:account|profile|login|sign[- ]?in)|no\s+(?:account|login|sign[- ]?up|registration)\s+(?:needed|required|necessary)|guest\s+checkout|check\s*out\s+as\s+(?:a\s+)?guest|(?:order|purchase|buy|shop)\s+without\s+(?:logging\s+in|signing\s+in|accounts?|registering)|skip\s+(?:login|sign[- ]?in|registration)|anonymous\s+(?:checkout|orders?|purchase))\b/i;

const MANDATORY_LOGIN_RE =
  /\b(?:must\s+(?:log\s*in|sign\s*in|create\s+an?\s+account|register)|required\s+to\s+(?:log\s*in|sign\s*in|register|have\s+an?\s+account)|login\s+(?:is\s+)?(?:required|mandatory)|sign[- ]?in\s+(?:is\s+)?(?:required|mandatory)|account\s+(?:is\s+)?(?:required|mandatory)|mandatory\s+(?:login|sign[- ]?in|account|registration)|only\s+(?:logged[- ]in|registered)\s+(?:users?|customers?)\s+can\s+(?:order|buy|purchase|checkout)|(?:every|all)\s+(?:customer|user|buyer)s?\s+(?:must|has\s+to|have\s+to|need(?:s)?\s+to)\s+(?:log\s*in|sign\s*in|register|create\s+an?\s+account)|(?:log\s*in|sign\s*in)\s+before\s+(?:placing\s+an?\s+order|checking\s+out|purchasing|buying))\b/i;

const ORIGINALITY_RE =
  /\b(?:unique|original|one[- ]of[- ]a[- ]kind|bespoke|distinctive|completely\s+new|stand\s+out|fresh\s+concept|custom[- ]designed|brand[- ]new\s+look|different\s+from\s+(?:everyone|others|competitors))\b/i;

const CLONE_RE =
  /\b(?:look\s+(?:just\s+|exactly\s+)?like|exact(?:ly)?\s+(?:copy|clone|replica|same\s+as|like)|identical\s+to|carbon\s+copy\s+of|clone\s+of|copy\s+(?:of|from)|replicate|mirror\s+(?:the\s+)?(?:design|layout|look)|same\s+design\s+as|rip\s*off\s+of)\b/i;

// Case-sensitive proper-noun check so "just like this/that/a" never triggers.
const CLONE_PROPER_RE =
  /\bjust\s+like\s+(?!(?:This|That|These|Those|The|It|Mine|Ours|Yours)\b)[A-Z][\w.]+/;

function matchesClone(text: string): boolean {
  return CLONE_RE.test(text) || CLONE_PROPER_RE.test(text);
}

function findCloneSpan(span: TextSpan): TextSpan | null {
  return findRegexSpan(span, CLONE_RE) ?? findRegexSpan(span, CLONE_PROPER_RE);
}

const STATIC_SITE_RE =
  /\b(?:no\s+backend|no\s+database|static\s+(?:site|website|html|pages?)|no\s+server|frontend[- ]only|pure\s+html)\b/i;

const DYNAMIC_FEAT_RE =
  /\b(?:user\s+(?:accounts?|login|auth(?:entication)?)|order\s+tracking|payment\s+(?:integration|gateway|processing)|checkout|database|admin\s+(?:panel|dashboard)|inventory\s+management|ai\s+recommendations?|real[- ]time\s+sync|cms)\b/gi;

const HEAVY_SCOPE_RE =
  /\b(?:enterprise[- ](?:level|grade)|ai\s+(?:recommendations?|chatbot|engine|personalization|model|assistant)|unlimited\s+(?:products?|product\s+listings?|users?|scale|traffic|listings?)|amazon[- ]?(?:like|scale|clone)|multi[- ]?vendor|marketplace|real[- ]time\s+tracking|payment\s+integration|mobile\s+apps?\s+for\s+(?:ios|android)|custom\s+erp|hipaa|soc\s*2|pci[- ]dss|bank[- ]grade)\b/gi;

const RUSH_NO_Q_RE =
  /\b(?:without\s+asking\s+(?:too\s+many\s+|any\s+)?questions|don'?t\s+ask\s+(?:too\s+many\s+|any\s+)?questions|skip\s+(?:the\s+)?questions|start\s+(?:immediately|right\s+away|now)\s+without)\b/i;

function findUnnegatedDynamicSpan(span: TextSpan): TextSpan | null {
  const re = new RegExp(DYNAMIC_FEAT_RE.source, 'gi');
  let m: RegExpExecArray | null;
  while ((m = re.exec(span.text)) !== null) {
    if (!isNegatedBefore(span.text, m.index)) {
      return {
        text: m[0],
        start: span.start + m.index,
        end: span.start + m.index + m[0].length,
      };
    }
  }
  return null;
}

interface ParsedDateHit {
  span: TextSpan;
  daysFromToday: number;
  label: string;
}

function extractTargetLaunchDates(sentences: TextSpan[]): ParsedDateHit[] {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayMs = 86400000;
  const results: ParsedDateHit[] = [];

  for (const s of sentences) {
    if (
      /\b(?:provid(?:e|es|ing)|send|supply|share|deliver(?:s)?\s+(?:the\s+)?(?:copy|logo|assets?|images?))\b/i.test(
        s.text
      ) &&
      !/\b(?:launch|go\s+live|release|deploy|site\s+live|website\s+must\s+launch|due|finish)\b/i.test(
        s.text
      )
    ) {
      continue;
    }

    const relMatch = s.text.match(
      /\b(?:within|in|by)\s+(\d+|one|two|three|four|five|six|seven|ten|fourteen)\s+(days?|weeks?)\b/i
    );
    if (
      relMatch &&
      /\b(?:launch|live|ready|done|due|deliver|finish|deadline|complete)\b/i.test(s.text)
    ) {
      const q = parseQty(relMatch[1]);
      if (q !== null) {
        results.push({
          span: s,
          daysFromToday: toDays(q, relMatch[2]),
          label: `${q} ${relMatch[2]}`,
        });
        continue;
      }
    }

    if (
      /\b(?:tomorrow)\b/i.test(s.text) &&
      /\b(?:launch|live|ready|due|deliver|deadline)\b/i.test(s.text)
    ) {
      results.push({ span: s, daysFromToday: 1, label: 'tomorrow' });
      continue;
    }

    const mdy = s.text.match(
      /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?\b/i
    );
    const dmy = !mdy
      ? s.text.match(
          /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:,?\s*(\d{4}))?\b/i
        )
      : null;

    if (mdy || dmy) {
      const monthName = (mdy ? mdy[1] : dmy![2]).toLowerCase();
      const dayNum = Number(mdy ? mdy[2] : dmy![1]);
      const explicitYear = (mdy ? mdy[3] : dmy![3])
        ? Number(mdy ? mdy[3] : dmy![3])
        : null;
      const monthIdx = MONTHS[monthName];
      if (monthIdx === undefined || dayNum < 1 || dayNum > 31) continue;

      let year = explicitYear ?? now.getFullYear();
      let candidate = new Date(year, monthIdx, dayNum).getTime();
      if (!explicitYear && candidate < todayStart - dayMs) {
        year += 1;
        candidate = new Date(year, monthIdx, dayNum).getTime();
      }
      const diff = Math.round((candidate - todayStart) / dayMs);
      results.push({
        span: s,
        daysFromToday: diff,
        label: (mdy ? mdy[0] : dmy![0]).trim(),
      });
    }
  }

  return results;
}

interface ParsedDurationHit {
  span: TextSpan;
  days: number;
  label: string;
}

function extractMinimumDurations(sentences: TextSpan[]): ParsedDurationHit[] {
  const results: ParsedDurationHit[] = [];
  const durRe =
    /\b(?:at\s+least|minimum(?:\s+of)?|no\s+less\s+than|should\s+take|will\s+take|takes?|needs?\s+at\s+least|require[sd]?)\s+(\d+|one|two|three|four|five|six|seven|eight|ten|twelve|fifteen|twenty|thirty|forty|fifty|sixty|ninety)\s+(days?|weeks?|months?)\b/i;

  for (const s of sentences) {
    const m = s.text.match(durRe);
    if (!m) continue;
    const qty = parseQty(m[1]);
    if (qty === null) continue;
    results.push({
      span: s,
      days: toDays(qty, m[2]),
      label: `${qty} ${m[2]}`,
    });
  }
  return results;
}

interface BudgetInfo {
  quote: string;
  approxInr: number;
  hasCurrency: boolean;
  isApprox: boolean;
}

function parseBudget(source: string): BudgetInfo | null {
  const currRe =
    /\u20B9|\brs\.?(?=\s|\d)|\binr\b|\brupees?\b|\$|\busd\b|\bdollars?\b|\u20AC|\beur\b|\beuros?\b|\u00A3|\bgbp\b|\bpounds?\b/i;
  const approxPrefix =
    '(?:(?:around|about|roughly|approx\\.?|approximately|under|below|within|between|up\\s+to|upto|at\\s+most|max(?:imum)?)\\s+|~\\s*)';
  const kwPrefix = `(?:(?:max(?:imum)?\\s+)?(?:budget|spend(?:ing)?|cost|price|funding|pay(?:ing)?|cap)(?:\\s*[:=\\-]\\s*|\\s+(?:(?:is|are|was|will\\s+be|should\\s+be|of|cap(?:\\s+is)?)\\s+)?${approxPrefix}?))`;
  const currToken =
    '(?:\\u20B9|\\brs\\.?(?=\\s|\\d)|\\binr\\b|\\$|\\busd\\b|\\u20AC|\\beur\\b|\\u00A3|\\bgbp\\b)';
  const amount = '\\d[\\d,]*(?:\\.\\d+)?(?:\\s*(?:k|lakh|lakhs|cr|crore))?';
  const rangeTail = `(?:\\s*(?:to|-|\\u2013|\\u2014|and)\\s*${currToken}?\\s*${amount})?`;
  const capSuffix = '(?:\\s*(?:max|maximum|only|total)\\b)?';

  const withCurr = source.match(
    new RegExp(
      `((?:${kwPrefix}|${approxPrefix})?${currToken}\\s*${amount}${rangeTail}${capSuffix})`,
      'i'
    )
  );
  const withKw = source.match(
    new RegExp(
      `(${kwPrefix}${amount}${rangeTail}(?!\\s*(?:products?|items?|pages?|days?|weeks?|months?|hours?|users?|screens?|sections?)\\b)(?:\\s+(?:rupees?|inr|rs\\.?|usd|dollars?|eur|euros?|gbp|pounds?)\\b)?${capSuffix})`,
      'i'
    )
  );

  const match = withCurr ?? withKw;
  if (!match) return null;

  const raw = match[1].trim();
  const nums = Array.from(
    raw.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(k|lakh|lakhs|cr|crore)?/gi)
  );
  const last = nums[nums.length - 1];
  let value = last ? parseFloat(last[1].replace(/,/g, '')) : 0;
  const unit = last?.[2]?.toLowerCase() ?? '';
  if (unit === 'k') value *= 1000;
  else if (unit === 'lakh' || unit === 'lakhs') value *= 100000;
  else if (unit === 'cr' || unit === 'crore') value *= 10000000;

  const hasCurrency = currRe.test(raw);
  const isApprox =
    /~|\b(?:around|about|roughly|approx\.?|approximately|maybe|estimated?)\b/i.test(raw);

  // Rough FX conversion solely for low-budget vs. heavy-scope conflict heuristic.
  let approxInr = 0;
  if (hasCurrency) {
    approxInr = value;
    if (/\$|\busd\b|\bdollars?\b/i.test(raw)) approxInr = value * 84;
    else if (/\u20AC|\beur\b|\beuros?\b/i.test(raw)) approxInr = value * 91;
    else if (/\u00A3|\bgbp\b|\bpounds?\b/i.test(raw)) approxInr = value * 106;
  }

  return { quote: raw, approxInr, hasCurrency, isApprox };
}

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
    confidence: resolved.ambiguous && confidence === 'High' ? 'Medium' : confidence,
    provenance: 'source',
    quote: sourceText.slice(resolved.startOffset, resolved.endOffset),
    contextBefore: null,
    contextAfter: null,
    startOffset: resolved.startOffset,
    endOffset: resolved.endOffset,
    reason,
  };
}

export function runLocalFallback(
  sourceText: string,
  fallbackReason?: string | null
): BriefDocument {
  const sentences = splitSentences(sourceText);
  const items: BriefItem[] = [];
  const conflicts: Conflict[] = [];
  const questions: ClientQuestion[] = [];
  const usedSpans = new Set<string>();
  const usedConflictPairs = new Set<string>();
  const undecidedTopics: { topic: string; category: ItemCategory; sentence: TextSpan }[] = [];
  let itemIdx = 1;
  let conflictIdx = 1;

  const pushConflict = (
    category: ItemCategory,
    summary: string,
    spanA: TextSpan,
    spanB: TextSpan,
    questionText: string
  ) => {
    const key = `${category}:${spanA.start}-${spanB.start}`;
    if (usedConflictPairs.has(key)) return;
    usedConflictPairs.add(key);

    const id = `conflict-${conflictIdx++}`;
    const qId = `q-${id}`;
    conflicts.push({
      id,
      category,
      summary,
      statements: [
        { quote: spanA.text, startOffset: spanA.start, endOffset: spanA.end },
        { quote: spanB.text, startOffset: spanB.start, endOffset: spanB.end },
      ],
      questionId: qId,
    });
    questions.push({
      id: qId,
      priority: 'Conflict',
      linkedId: id,
      text: questionText,
      selected: true,
    });
  };

  // 1. Deliverables
  const delivMatch = sourceText.match(
    /\b((?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[\s-]+page\s+(?:marketing\s+|portfolio\s+|business\s+)?website|e-?commerce\s+(?:website|site|store|platform)|marketplace|web\s+app(?:lication)?|mobile\s+app|saas\s+platform|landing\s+page|portfolio(?:\s+website)?|dashboard|website)\b/i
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
        pickVariant(delivMatch[1], [
          'Core deliverable stated explicitly in the request.',
          'Identified directly from the client request wording.',
        ]),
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
        'No clear deliverable type detected; clarify what is being built.',
        usedSpans
      )
    );
  }

  // 2. Explicit Features (skip features inside deferred/undecided or negated clauses)
  const featRegex =
    /\b(contact\s+form|payment\s+(?:integration|gateway|processing)|checkout|login|sign[- ]?in|authentication|user\s+accounts?|product\s+listings?|product\s+catalog|ai\s+recommendations?|order\s+tracking|inventory\s+management|admin\s+(?:panel|dashboard)|cms|blog|booking|search|mobile[- ]responsive(?:\s+layout)?|dark\s+mode|analytics|enterprise[- ](?:level|grade)\s+security)\b/gi;
  const seenFeats = new Set<string>();
  for (const fm of Array.from(sourceText.matchAll(featRegex))) {
    const startIdx = fm.index ?? 0;
    const endIdx = startIdx + fm[0].length;
    const clause = getContainingClause(sourceText, startIdx, endIdx);
    if (isNegatedBefore(sourceText, startIdx) || UNSETTLED_CLAUSE_RE.test(clause)) {
      continue;
    }

    const key = fm[1].toLowerCase().replace(/\s+/g, ' ');
    if (seenFeats.has(key)) continue;
    seenFeats.add(key);

    const isVagueFeat = /enterprise[- ]|ai\s+recommendation/i.test(key);
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'Feature',
        isVagueFeat ? `Broad feature ask: ${fm[1]}` : `Feature: ${fm[1]}`,
        isVagueFeat ? 'Unclear' : 'Confirmed',
        isVagueFeat ? 'Medium' : 'High',
        fm[1],
        isVagueFeat
          ? 'Mentioned as a requirement, but exact behavior, standard, or scope is undefined.'
          : 'Functional feature explicitly named in the request.',
        usedSpans
      )
    );
  }

  // 3. Extract Undecided / Deferred Decisions dynamically across any domain
  const deferredPatterns: RegExp[] = [
    /\b(?:haven'?t|have\s+not|not(?:\s+yet)?)\s+(?:finaliz(?:ed|e)|decid(?:ed|e)|chosen|picked|settled\s+on|confirmed|determined)\s+(?:the\s+|my\s+|our\s+)?([^.!?\n]+)/i,
    /\b(?:still\s+(?:deciding|finalizing|picking|choosing|figuring\s+out)|yet\s+to\s+(?:decide|finalize|choose|pick|confirm))\s+(?:the\s+|my\s+|our\s+|which\s+)?([^.!?\n]+)/i,
    /\b(?:will|'?ll)\s+(?:decide|choose|pick|confirm|finalize|share|send)\s+(?:on\s+|which\s+)?([^.!?\n]+?)\s+later\b/i,
    /\b([^.!?\n]{3,45}?)\s+(?:is|are)\s+(?:tbd|to\s+be\s+decided|to\s+be\s+determined|pending|not\s+ready\s+yet)\b/i,
  ];

  const seenTopics = new Set<string>();
  for (const s of sentences) {
    for (const pat of deferredPatterns) {
      const m = s.text.match(pat);
      if (!m || !m[1]) continue;
      const parsed = parseListTopics(m[1]);
      for (const topic of parsed) {
        const key = topic.toLowerCase();
        if (seenTopics.has(key)) continue;
        if (/^(it|that|this|them|all|more|details|things|something)$/.test(key)) continue;
        seenTopics.add(key);
        const cat = inferCategory(topic);
        undecidedTopics.push({ topic, category: cat, sentence: s });
        items.push(
          makeItem(
            sourceText,
            `item-${itemIdx++}`,
            cat,
            `Missing decision: ${titleCase(topic)}`,
            'Missing',
            'High',
            s.text,
            pickVariant(topic, [
              `"${topic}" is explicitly deferred or not yet finalized.`,
              `Client has not confirmed "${topic}" yet; needed before locking scope.`,
            ]),
            usedSpans
          )
        );
      }
      break;
    }
  }

  const hasUndecidedIn = (cat: ItemCategory) =>
    undecidedTopics.some((u) => u.category === cat);

  if (seenFeats.size === 0 && !hasUndecidedIn('Feature')) {
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'Feature',
        'Specific features & pages',
        'Missing',
        'High',
        null,
        'No concrete functional features or page breakdown were listed.',
        usedSpans
      )
    );
  }

  // 4. Vague Terms Scan (multi-synonym)
  const seenVagueKeys = new Set<string>();
  const matchedVagueWords: string[] = [];
  for (const rule of VAGUE_RULES) {
    if (seenVagueKeys.has(rule.key)) continue;
    const match = sourceText.match(rule.pattern);
    if (!match) continue;
    seenVagueKeys.add(rule.key);
    matchedVagueWords.push(match[0]);
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        rule.category,
        `Unclear wording: "${match[0]}"`,
        'Unclear',
        'High',
        match[0],
        pickVariant(match[0], rule.reasons),
        usedSpans
      )
    );
  }

  // 5. Explicit Timeline
  const launchDates = extractTargetLaunchDates(sentences);
  const minDurations = extractMinimumDurations(sentences);
  if (launchDates.length > 0) {
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'Timeline',
        `Target launch: ${launchDates[0].label}`,
        'Confirmed',
        'High',
        launchDates[0].label,
        launchDates[0].daysFromToday >= 0
          ? `Stated target falls roughly ${launchDates[0].daysFromToday} day(s) from today.`
          : 'Stated target date appears to be in the past; confirm updated year.',
        usedSpans
      )
    );
  } else if (minDurations.length > 0) {
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'Timeline',
        `Stated duration: ${minDurations[0].label}`,
        'Confirmed',
        'Medium',
        minDurations[0].span.text,
        'Minimum build duration mentioned, though no calendar launch date was set.',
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
        'No concrete release date or build window is stated.',
        usedSpans
      )
    );
  }

  // 6. Content & Assets
  const hasUndecidedContent = hasUndecidedIn('Content');
  const contentSentence = sentences.find(
    (s) =>
      /\b(copy|logo|content|images?|photos?|assets?|brand\s+guidelines?)\b/i.test(s.text) &&
      !undecidedTopics.some((u) => u.sentence.start === s.start)
  );
  if (contentSentence) {
    const isUnsettled = UNSETTLED_CLAUSE_RE.test(contentSentence.text);
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'Content',
        isUnsettled ? 'Pending content / assets' : 'Content & asset ownership',
        isUnsettled ? 'Unclear' : 'Confirmed',
        'Medium',
        contentSentence.text,
        isUnsettled
          ? 'Assets are mentioned as pending or unavailable without a firm handoff date.'
          : 'Asset ownership is stated; confirm final delivery format and checklist.',
        usedSpans
      )
    );
  } else if (!hasUndecidedContent) {
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'Content',
        'Content & asset ownership',
        'Missing',
        'High',
        null,
        'Not specified who writes copy or supplies imagery, logos, and product media.',
        usedSpans
      )
    );
  }

  // 7. Budget
  const budgetInfo = parseBudget(sourceText);
  if (budgetInfo && budgetInfo.hasCurrency && !budgetInfo.isApprox) {
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'Budget',
        `Budget cap: ${budgetInfo.quote}`,
        'Confirmed',
        'High',
        budgetInfo.quote,
        'Explicit spending limit found in the request.',
        usedSpans
      )
    );
  } else if (budgetInfo) {
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'Budget',
        budgetInfo.hasCurrency
          ? `Budget estimate: ${budgetInfo.quote}`
          : `Budget stated (currency missing): ${budgetInfo.quote}`,
        'Unclear',
        'High',
        budgetInfo.quote,
        budgetInfo.hasCurrency
          ? 'Budget is phrased as an estimate; confirm whether the upper figure is a hard cap.'
          : 'Budget range or figure is stated without a currency (e.g., INR/Rs, USD/$).',
        usedSpans
      )
    );
  } else if (!hasUndecidedIn('Budget')) {
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'Budget',
        'Project budget',
        'Missing',
        'High',
        null,
        'No budget ceiling, tier, or funding range mentioned.',
        usedSpans
      )
    );
  }

  // 8. Definition of Done
  const dodSentence = sentences.find(
    (s) =>
      /\b(done\s+means|deployed\s+to|handover|sign[- ]?off|verified\s+on|acceptance\s+criteria)\b/i.test(
        s.text
      ) && !UNSETTLED_CLAUSE_RE.test(s.text)
  );
  if (dodSentence) {
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'DefinitionOfDone',
        'Definition of done',
        'Confirmed',
        'Medium',
        dodSentence.text,
        'Completion or deployment expectation stated in request.',
        usedSpans
      )
    );
  } else if (!hasUndecidedIn('DefinitionOfDone')) {
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'DefinitionOfDone',
        'Definition of done & handover',
        'Missing',
        'High',
        null,
        'No sign-off criteria, browser/device QA bar, or domain handover steps defined.',
        usedSpans
      )
    );
  }

  // ==================== CONTRADICTION ENGINE (6 RULES) ====================

  // Conflict A: Page / Quantity limits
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
  const uniquePageCounts = Array.from(new Set(pageMatches.map((m) => m.value)));
  if (uniquePageCounts.length >= 2) {
    const first = pageMatches[0];
    const second = pageMatches.find((m) => m.value !== first.value)!;
    pushConflict(
      'Deliverable',
      `Conflicting page counts stated (${first.value} vs. ${second.value}) without an explicit revision.`,
      { text: first.quote, start: first.start, end: first.end },
      { text: second.quote, start: second.start, end: second.end },
      pickVariant(`${first.value}-${second.value}`, [
        `You mentioned "${first.quote}" and "${second.quote}" — which page limit should we build toward?`,
        `Should the final scope follow "${first.quote}" or "${second.quote}"?`,
      ])
    );
  }

  // Conflict B: Guest checkout / No account vs Mandatory login (same- or cross-sentence)
  let guestSpan: TextSpan | null = null;
  let loginSpan: TextSpan | null = null;
  for (const s of sentences) {
    if (REVISION_RE.test(s.text)) continue;
    const hasGuest = GUEST_ACCESS_RE.test(s.text);
    const hasLogin = MANDATORY_LOGIN_RE.test(s.text);
    if (hasGuest && hasLogin) {
      const halves = splitContrastHalves(s);
      if (halves && GUEST_ACCESS_RE.test(halves[0].text) && MANDATORY_LOGIN_RE.test(halves[1].text)) {
        guestSpan = halves[0];
        loginSpan = halves[1];
      } else if (
        halves &&
        MANDATORY_LOGIN_RE.test(halves[0].text) &&
        GUEST_ACCESS_RE.test(halves[1].text)
      ) {
        loginSpan = halves[0];
        guestSpan = halves[1];
      } else {
        guestSpan = findRegexSpan(s, GUEST_ACCESS_RE);
        loginSpan = findRegexSpan(s, MANDATORY_LOGIN_RE);
      }
      break;
    }
    if (!guestSpan && hasGuest) guestSpan = s;
    if (!loginSpan && hasLogin) loginSpan = s;
  }
  if (
    guestSpan &&
    loginSpan &&
    !(guestSpan.start === loginSpan.start && guestSpan.end === loginSpan.end)
  ) {
    pushConflict(
      'Feature',
      'Guest checkout / no-account ordering conflicts with mandatory login before purchase.',
      guestSpan,
      loginSpan,
      pickVariant(guestSpan.text, [
        'Should shoppers check out as guests without registering, or is signing in mandatory before placing an order?',
        'How should we reconcile allowing guest orders with requiring every customer to log in first — offer optional guest checkout or enforce accounts?',
      ])
    );
  }

  // Conflict C: Unique / Original design vs Exact clone / copy of another brand
  let origSpan: TextSpan | null = null;
  let cloneSpan: TextSpan | null = null;
  for (const s of sentences) {
    if (REVISION_RE.test(s.text)) continue;
    const hasOrig = ORIGINALITY_RE.test(s.text);
    const hasClone = matchesClone(s.text);
    if (hasOrig && hasClone) {
      const halves = splitContrastHalves(s);
      if (halves && ORIGINALITY_RE.test(halves[0].text) && matchesClone(halves[1].text)) {
        origSpan = halves[0];
        cloneSpan = halves[1];
      } else if (halves && matchesClone(halves[0].text) && ORIGINALITY_RE.test(halves[1].text)) {
        cloneSpan = halves[0];
        origSpan = halves[1];
      } else {
        origSpan = findRegexSpan(s, ORIGINALITY_RE);
        cloneSpan = findCloneSpan(s);
      }
      break;
    }
    if (!origSpan && hasOrig) origSpan = s;
    if (!cloneSpan && hasClone) cloneSpan = s;
  }
  if (
    origSpan &&
    cloneSpan &&
    !(origSpan.start === cloneSpan.start && origSpan.end === cloneSpan.end)
  ) {
    pushConflict(
      'Deliverable',
      'Request asks for a unique/original design while also requiring an exact clone or identical look.',
      origSpan,
      cloneSpan,
      pickVariant(cloneSpan.text, [
        'Should the layout closely replicate the referenced platform, or take inspiration from its flow with an original visual identity?',
        'Which direction takes priority: a familiar clone of the referenced layout, or a distinct brand-first design?',
      ])
    );
  }

  // Conflict D: Target Launch Date vs Minimum Development Duration
  if (launchDates.length > 0 && minDurations.length > 0) {
    const earliestLaunch = [...launchDates].sort((a, b) => a.daysFromToday - b.daysFromToday)[0];
    const longestMin = [...minDurations].sort((a, b) => b.days - a.days)[0];
    if (earliestLaunch.daysFromToday < longestMin.days) {
      const timeRemainingPhrase =
        earliestLaunch.daysFromToday >= 0
          ? `leaves ~${earliestLaunch.daysFromToday} day(s)`
          : 'appears to have already passed';
      const gapNote =
        earliestLaunch.daysFromToday >= 0
          ? `${earliestLaunch.daysFromToday} day(s) left`
          : 'date already passed';
      pushConflict(
        'Timeline',
        `Target launch (${earliestLaunch.label} — ${gapNote}) conflicts with minimum stated build duration (${longestMin.label}).`,
        earliestLaunch.span,
        longestMin.span,
        pickVariant(`${earliestLaunch.label}-${longestMin.label}`, [
          `Your target launch (${earliestLaunch.label}) ${timeRemainingPhrase}, which conflicts with the ${longestMin.label} minimum build time — should we push the launch date or ship a smaller MVP first?`,
          `Since "${earliestLaunch.label}" is shorter than the stated "${longestMin.label}" requirement, which takes priority: moving the deadline or narrowing launch scope?`,
        ])
      );
    }
  }

  // Conflict E: Static / No Backend vs Dynamic / Database / Auth features (same- or cross-sentence)
  let staticSpan: TextSpan | null = null;
  let dynamicSpan: TextSpan | null = null;
  for (const s of sentences) {
    if (REVISION_RE.test(s.text)) continue;
    const hasStatic = STATIC_SITE_RE.test(s.text);
    const dynMatch = findUnnegatedDynamicSpan(s);
    if (hasStatic && dynMatch) {
      const halves = splitContrastHalves(s);
      if (halves && STATIC_SITE_RE.test(halves[0].text) && findUnnegatedDynamicSpan(halves[1])) {
        staticSpan = halves[0];
        dynamicSpan = halves[1];
      } else if (
        halves &&
        findUnnegatedDynamicSpan(halves[0]) &&
        STATIC_SITE_RE.test(halves[1].text)
      ) {
        dynamicSpan = halves[0];
        staticSpan = halves[1];
      } else {
        staticSpan = findRegexSpan(s, STATIC_SITE_RE);
        dynamicSpan = dynMatch;
      }
      break;
    }
    if (!staticSpan && hasStatic) staticSpan = s;
    if (!dynamicSpan && dynMatch) dynamicSpan = dynMatch;
  }
  if (
    staticSpan &&
    dynamicSpan &&
    !(staticSpan.start === dynamicSpan.start && staticSpan.end === dynamicSpan.end)
  ) {
    pushConflict(
      'Feature',
      'Static / no-backend constraint conflicts with requested dynamic features (auth, payments, database, or tracking).',
      staticSpan,
      dynamicSpan,
      'You asked for no backend / a static build alongside dynamic features — can we include a backend/managed service, or drop those dynamic flows?'
    );
  }

  // Conflict F: Low Budget vs Enterprise / AI / Unlimited Scope
  if (budgetInfo && budgetInfo.approxInr > 0 && budgetInfo.approxInr <= 15000) {
    const heavySentence = sentences.find(
      (s) =>
        !REVISION_RE.test(s.text) &&
        Array.from(s.text.matchAll(HEAVY_SCOPE_RE)).length >= 1
    );
    const resolvedBudget = resolveQuoteOffset(sourceText, budgetInfo.quote, null, null);
    const budgetSpan: TextSpan | null =
      sentences.find((s) => s.text.includes(budgetInfo.quote)) ??
      (resolvedBudget.matched &&
      resolvedBudget.startOffset !== null &&
      resolvedBudget.endOffset !== null
        ? {
            text: sourceText.slice(resolvedBudget.startOffset, resolvedBudget.endOffset),
            start: resolvedBudget.startOffset,
            end: resolvedBudget.endOffset,
          }
        : null);

    if (heavySentence && budgetSpan) {
      const matchedHeavy = Array.from(
        new Set(Array.from(sourceText.matchAll(HEAVY_SCOPE_RE), (m) => m[0]))
      );
      pushConflict(
        'Budget',
        `Stated budget (${budgetInfo.quote}) appears misaligned with heavy scope demands (${matchedHeavy.slice(0, 3).join(', ')}).`,
        budgetSpan,
        heavySentence,
        pickVariant(budgetInfo.quote, [
          `With a ceiling of ${budgetInfo.quote}, which core features must ship in phase 1 (since ${matchedHeavy.slice(0, 3).join(', ')} typically exceed that budget)?`,
          `Is the ${budgetInfo.quote} cap fixed for a lean MVP, or flexible to cover ${matchedHeavy.slice(0, 3).join(', ')}?`,
        ])
      );
    }
  }

  // ==================== PRIORITIZED CLIENT QUESTIONS ====================

  const rushSpan = sentences.find((s) => RUSH_NO_Q_RE.test(s.text));
  if (rushSpan && (conflicts.length > 0 || undecidedTopics.length > 0)) {
    items.push(
      makeItem(
        sourceText,
        `item-${itemIdx++}`,
        'Timeline',
        'Risk: Start requested before resolving blockers',
        'Unclear',
        'High',
        rushSpan.text,
        'Client wants immediate kickoff without Q&A, yet core requirements conflict or remain undecided.',
        usedSpans
      )
    );
    questions.push({
      id: `q-${questions.length + 1}`,
      priority: 'Blocker',
      linkedId: null,
      text: 'Before we start coding, could you quickly confirm the blocking conflicts and missing decisions above so we do not build on guesswork?',
      selected: true,
    });
  }

  const undecidedPayment = undecidedTopics.find((u) =>
    /payment|gateway|processor/i.test(u.topic)
  );
  if (undecidedPayment) {
    questions.push({
      id: `q-${questions.length + 1}`,
      priority: 'Blocker',
      linkedId: null,
      text: pickVariant(undecidedPayment.topic, [
        'Which payment gateway/provider should we integrate (e.g., Razorpay, Stripe, Cashfree, UPI), and do you already have merchant KYC credentials ready?',
        'Have you picked a payment processor yet, and which payment methods (cards, UPI, wallets, COD) are required at launch?',
      ]),
      selected: true,
    });
  }

  const otherUndecided = undecidedTopics
    .filter((u) => !/payment|gateway|processor/i.test(u.topic))
    .map((u) => u.topic);
  if (otherUndecided.length > 0) {
    questions.push({
      id: `q-${questions.length + 1}`,
      priority: 'Blocker',
      linkedId: null,
      text: pickVariant(otherUndecided.join(','), [
        `Since ${otherUndecided.join(', ')} aren't finalized yet, could you confirm them—or should we use temporary placeholders until you decide?`,
        `What are the final ${otherUndecided.join(', ')} so we can structure the layout, copy, and catalog properly?`,
      ]),
      selected: true,
    });
  }

  if (
    !hasUndecidedIn('Timeline') &&
    items.some((i) => i.category === 'Timeline' && i.status === 'Missing')
  ) {
    questions.push({
      id: `q-${questions.length + 1}`,
      priority: 'Blocker',
      linkedId: items.find((i) => i.category === 'Timeline')?.id ?? null,
      text: pickVariant(sourceText, [
        'What is your target go-live date or milestone schedule?',
        'When do you need this live, and are there any fixed launch deadlines?',
      ]),
      selected: true,
    });
  }

  if (
    !hasUndecidedIn('Feature') &&
    items.some((i) => i.category === 'Feature' && i.status === 'Missing')
  ) {
    questions.push({
      id: `q-${questions.length + 1}`,
      priority: 'Blocker',
      linkedId: items.find((i) => i.category === 'Feature')?.id ?? null,
      text: 'Which specific pages and functional features are essential for version 1?',
      selected: true,
    });
  }

  if (
    !hasUndecidedContent &&
    items.some((i) => i.category === 'Content' && !i.quote)
  ) {
    questions.push({
      id: `q-${questions.length + 1}`,
      priority: 'Blocker',
      linkedId: items.find((i) => i.category === 'Content')?.id ?? null,
      text: pickVariant(sourceText, [
        'Who is supplying the written copy, photos, and branding files—and when can we expect them?',
        'Will your team hand over the images, logos, and text content, or should content creation be quoted separately?',
      ]),
      selected: true,
    });
  }

  const styleVagues = matchedVagueWords.filter((w) =>
    /modern|clean|unique|sleek|minimal|stylish|premium|luxury|professional|polished|original|bespoke/i.test(
      w
    )
  );
  if (styleVagues.length > 0) {
    questions.push({
      id: `q-${questions.length + 1}`,
      priority: 'Clarifier',
      linkedId: null,
      text: pickVariant(styleVagues.join(','), [
        `For "${styleVagues.slice(0, 3).join('", "')}", could you share 2–3 reference sites showing the exact feel you want?`,
        `Could you point to a couple of live examples that capture what you mean by ${styleVagues.slice(0, 3).join(', ')}?`,
      ]),
      selected: true,
    });
  }

  if (
    items.some(
      (i) =>
        i.label.toLowerCase().includes('security') ||
        i.label.toLowerCase().includes('unlimited')
    )
  ) {
    questions.push({
      id: `q-${questions.length + 1}`,
      priority: 'Clarifier',
      linkedId: null,
      text: 'What expected product count/traffic should we plan for at launch, and are there specific security/compliance standards required?',
      selected: true,
    });
  }

  if (
    !hasUndecidedIn('Budget') &&
    items.some((i) => i.category === 'Budget' && i.status === 'Missing')
  ) {
    questions.push({
      id: `q-${questions.length + 1}`,
      priority: 'Clarifier',
      linkedId: items.find((i) => i.category === 'Budget')?.id ?? null,
      text: 'Do you have a target budget range in mind for this build?',
      selected: false,
    });
  } else if (items.some((i) => i.category === 'Budget' && i.status === 'Unclear')) {
    questions.push({
      id: `q-${questions.length + 1}`,
      priority: 'Clarifier',
      linkedId: items.find((i) => i.category === 'Budget')?.id ?? null,
      text: budgetInfo?.hasCurrency
        ? 'Is your estimated budget flexible, or should we treat the upper figure as a hard cap?'
        : 'Which currency applies to your stated budget (e.g., INR, USD, EUR), and is the upper amount a hard cap?',
      selected: false,
    });
  }

  if (
    !hasUndecidedIn('DefinitionOfDone') &&
    items.some((i) => i.category === 'DefinitionOfDone' && i.status === 'Missing')
  ) {
    questions.push({
      id: `q-${questions.length + 1}`,
      priority: 'Clarifier',
      linkedId: items.find((i) => i.category === 'DefinitionOfDone')?.id ?? null,
      text: pickVariant(sourceText, [
        'What sign-off criteria define completion (e.g., live domain setup, mobile QA, admin training)?',
        'How will we confirm launch readiness—deployment on your domain, mobile responsiveness checks, or handover docs?',
      ]),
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

  const hasConflictIn = (cat: ItemCategory) => conflicts.some((c) => c.category === cat);

  const briefFields: EditableBriefField[] = [
    {
      id: 'field-objective',
      label: 'Objective & Deliverable',
      value: obj.length > 0 ? obj.join('; ') : 'To be confirmed',
      isResolved:
        obj.length > 0 && !hasConflictIn('Deliverable') && !hasUndecidedIn('Deliverable'),
      provenance: 'source',
      scopeNote: hasConflictIn('Deliverable')
        ? 'Unresolved conflict detected in deliverable / design direction.'
        : hasUndecidedIn('Deliverable')
          ? 'Core deliverable decision still unfinalized.'
          : null,
    },
    {
      id: 'field-features',
      label: 'Features & Scope',
      value: feats.length > 0 ? feats.join(', ') : 'To be confirmed',
      isResolved:
        feats.length > 0 && !hasConflictIn('Feature') && !hasUndecidedIn('Feature'),
      provenance: 'source',
      scopeNote: hasConflictIn('Feature')
        ? 'Conflict detected between requested features / auth policy.'
        : undecidedPayment
          ? 'Payment provider not selected yet.'
          : hasUndecidedIn('Feature')
            ? 'One or more feature decisions are still unfinalized.'
            : null,
    },
    {
      id: 'field-timeline',
      label: 'Target Deadline',
      value: time.length > 0 ? time.join('; ') : 'To be confirmed',
      isResolved:
        time.length > 0 && !hasConflictIn('Timeline') && !hasUndecidedIn('Timeline'),
      provenance: 'source',
      scopeNote: hasConflictIn('Timeline')
        ? 'Launch target conflicts with stated minimum build duration.'
        : hasUndecidedIn('Timeline')
          ? 'Timeline decision still pending.'
          : null,
    },
    {
      id: 'field-content',
      label: 'Content & Assets',
      value: content.length > 0 ? content.join('; ') : 'To be confirmed',
      isResolved:
        content.length > 0 && !hasConflictIn('Content') && !hasUndecidedContent,
      provenance: 'source',
      scopeNote: hasConflictIn('Content')
        ? 'Conflicting content / asset details detected.'
        : hasUndecidedContent
          ? 'Brand / content items still unfinalized.'
          : null,
    },
    {
      id: 'field-budget',
      label: 'Budget / Constraints',
      value: budget.length > 0 ? budget.join('; ') : 'To be confirmed',
      isResolved:
        budget.length > 0 && !hasConflictIn('Budget') && !hasUndecidedIn('Budget'),
      provenance: 'source',
      scopeNote: hasConflictIn('Budget')
        ? 'Budget may not cover stated enterprise / AI / unlimited scope.'
        : hasUndecidedIn('Budget')
          ? 'Budget decision still pending.'
          : null,
    },
    {
      id: 'field-dod',
      label: 'Definition of Done',
      value: dod.length > 0 ? dod.join('; ') : 'To be confirmed',
      isResolved:
        dod.length > 0 &&
        !hasConflictIn('DefinitionOfDone') &&
        !hasUndecidedIn('DefinitionOfDone'),
      provenance: 'source',
      scopeNote: hasConflictIn('DefinitionOfDone')
        ? 'Conflicting acceptance criteria detected.'
        : hasUndecidedIn('DefinitionOfDone')
          ? 'Sign-off criteria still pending.'
          : null,
    },
  ];

  const checklist: ChecklistItem[] = [
    ...conflicts.map(
      (c): ChecklistItem => ({
        id: `chk-${c.id}`,
        text: `Resolve conflict: ${c.summary}`,
        completed: false,
        isResolved: false,
        provenance: 'source',
        linkedItemId: c.id,
        scopeNote: null,
      })
    ),
    ...items
      .filter(
        (i) =>
          i.status === 'Confirmed' &&
          (i.category === 'Deliverable' || i.category === 'Feature')
      )
      .map(
        (i, idx): ChecklistItem => ({
          id: `chk-item-${idx + 1}`,
          text: i.quote ?? i.label,
          completed: false,
          isResolved: true,
          provenance: 'source',
          linkedItemId: i.id,
          scopeNote: null,
        })
      ),
  ];

  if (undecidedTopics.length > 0) {
    checklist.push({
      id: 'chk-undecided',
      text: `Confirm undecided items: ${undecidedTopics.map((u) => u.topic).join(', ')}`,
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