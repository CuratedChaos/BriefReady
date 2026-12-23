interface Req {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
}

interface Res {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => {
    json: (data: unknown) => void;
    end?: () => void;
  };
}

const MAX_INPUT_CHARS = 8000;

const CATEGORIES = [
  'Deliverable',
  'Feature',
  'Timeline',
  'Content',
  'Budget',
  'DefinitionOfDone',
] as const;

const STATUSES = ['Confirmed', 'Unclear', 'Missing'] as const;
const CONFIDENCES = ['High', 'Medium', 'Low'] as const;
const PRIORITIES = ['Conflict', 'Blocker', 'Clarifier'] as const;

type Category = (typeof CATEGORIES)[number];
type ItemStatus = (typeof STATUSES)[number];
type Confidence = (typeof CONFIDENCES)[number];
type Priority = (typeof PRIORITIES)[number];

interface EvidenceRef {
  quote: string;
  contextBefore: string | null;
  contextAfter: string | null;
}

interface AnalysisItem {
  category: Category;
  label: string;
  status: ItemStatus;
  confidence: Confidence;
  quote: string | null;
  contextBefore: string | null;
  contextAfter: string | null;
  reason: string;
}

interface AnalysisConflict {
  category: Category;
  summary: string;
  statementA: EvidenceRef;
  statementB: EvidenceRef;
  question: string;
}

interface AnalysisQuestion {
  priority: Priority;
  text: string;
}

interface AnalysisPayload {
  briefObjective: string;
  items: AnalysisItem[];
  conflicts: AnalysisConflict[];
  questions: AnalysisQuestion[];
}

const SYSTEM_PROMPT = `You are BriefReady, a strict evidence-backed project brief analyzer.
Follow the rule: "No Evidence, No Fact."
Return ONLY valid JSON matching this exact shape (no markdown fences, no commentary):
{
  "briefObjective": "one-line factual objective using only stated facts, or To be confirmed",
  "items": [
    {
      "category": "Deliverable | Feature | Timeline | Content | Budget | DefinitionOfDone",
      "label": "short title",
      "status": "Confirmed | Unclear | Missing",
      "confidence": "High | Medium | Low",
      "quote": "exact verbatim substring from the request, or null if Missing",
      "contextBefore": "up to 3 words before the quote, or null",
      "contextAfter": "up to 3 words after the quote, or null",
      "reason": "brief, natural explanation (avoid repetitive phrasing)"
    }
  ],
  "conflicts": [
    {
      "category": "Deliverable | Feature | Timeline | Content | Budget | DefinitionOfDone",
      "summary": "short conflict summary",
      "statementA": { "quote": "exact verbatim substring", "contextBefore": null, "contextAfter": null },
      "statementB": { "quote": "exact verbatim substring", "contextBefore": null, "contextAfter": null },
      "question": "neutral clarifying question without picking a winner"
    }
  ],
  "questions": [
    {
      "priority": "Blocker | Clarifier",
      "text": "clear, concise, naturally varied question tailored to the client's exact words"
    }
  ]
}
Rules:
1. NEVER return character offsets (startOffset/endOffset). Return exact verbatim quotes only.
2. NEVER promote assumptions or vague words ("modern", "clean", "unique", "bespoke", "simple", "quickly", "ASAP", "immediately", "enterprise-level", "unlimited", unspecified "AI features") to Confirmed — mark them Unclear.
3. Explicitly detect undecided/deferred choices across any phrasing ("haven't finalized", "will decide later", "TBD", "pending", "not sure yet") as Missing items (e.g., brand name, product categories, target audience, payment provider/gateway).
4. Actively check ALL contradiction types (ignoring explicit revisions like "actually"/"instead"):
  - Auth/access conflicts (guest checkout vs mandatory login)
  - Originality vs exact copy/clone conflicts ("unique" vs "look exactly like X")
  - Timeline conflicts (target launch date relative to Current Date vs minimum stated build duration, or two conflicting launch dates)
  - Quantity/page count conflicts (ignoring compatible subsets like "5 pages total, of which 3...")
  - Technical conflicts (no backend / static site vs dynamic auth/tracking/payments)
  - Budget vs scope mismatches (very low budget vs enterprise/AI/unlimited demands)
5. Vary your wording naturally across summaries, reasons, and questions — never repeat robotic templates.
6. Put contradiction questions ONLY inside conflicts[].question — do NOT duplicate them in questions[].
7. Always include Missing items if any of these are absent: Deliverables, Features, Timeline, Content/Brand ownership, Budget, DefinitionOfDone.`;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && list.includes(value as T);
}

function toTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function toNullableString(value: unknown): string | null {
  const trimmed = toTrimmedString(value);
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function parseEvidenceRef(value: unknown): EvidenceRef | null {
  if (!isPlainObject(value)) return null;
  const quote = toTrimmedString(value.quote);
  if (!quote) return null;
  return {
    quote,
    contextBefore: toNullableString(value.contextBefore),
    contextAfter: toNullableString(value.contextAfter),
  };
}

function sanitizeAnalysisPayload(raw: unknown): AnalysisPayload | null {
  if (!isPlainObject(raw) || !Array.isArray(raw.items)) {
    return null;
  }

  const briefObjective = toTrimmedString(raw.briefObjective) || 'To be confirmed';

  const items: AnalysisItem[] = [];
  for (const entry of raw.items) {
    if (!isPlainObject(entry)) continue;
    const category = entry.category;
    const label = toTrimmedString(entry.label);
    const rawStatus = entry.status;
    const rawConfidence = entry.confidence;
    if (!isOneOf(CATEGORIES, category) || !label || !isOneOf(STATUSES, rawStatus)) {
      continue;
    }

    const quote = toNullableString(entry.quote);
    // Enforce "No Evidence, No Fact" even if the model slips up.
    const status: ItemStatus = rawStatus === 'Confirmed' && !quote ? 'Unclear' : rawStatus;
    const confidence: Confidence =
      status === 'Unclear' && rawStatus === 'Confirmed'
        ? 'Low'
        : isOneOf(CONFIDENCES, rawConfidence)
          ? rawConfidence
          : 'Medium';

    items.push({
      category,
      label,
      status,
      confidence,
      quote,
      contextBefore: toNullableString(entry.contextBefore),
      contextAfter: toNullableString(entry.contextAfter),
      reason: toTrimmedString(entry.reason),
    });
  }

  const conflicts: AnalysisConflict[] = [];
  const conflictQuestionKeys = new Set<string>();
  if (Array.isArray(raw.conflicts)) {
    for (const entry of raw.conflicts) {
      if (!isPlainObject(entry)) continue;
      const category = entry.category;
      const summary = toTrimmedString(entry.summary);
      const statementA = parseEvidenceRef(entry.statementA);
      const statementB = parseEvidenceRef(entry.statementB);
      if (!isOneOf(CATEGORIES, category) || !summary || !statementA || !statementB) {
        continue;
      }

      const question = toTrimmedString(entry.question) || `Please clarify: ${summary}`;
      const qKey = normalizeKey(question);
      if (qKey) conflictQuestionKeys.add(qKey);

      conflicts.push({ category, summary, statementA, statementB, question });
    }
  }

  const questions: AnalysisQuestion[] = [];
  const seenQuestionKeys = new Set<string>(conflictQuestionKeys);
  if (Array.isArray(raw.questions)) {
    for (const entry of raw.questions) {
      if (!isPlainObject(entry)) continue;
      const text = toTrimmedString(entry.text);
      if (!text) continue;

      const key = normalizeKey(text);
      if (!key || seenQuestionKeys.has(key)) continue;
      seenQuestionKeys.add(key);

      const priority: Priority = isOneOf(PRIORITIES, entry.priority)
        ? entry.priority
        : 'Clarifier';
      questions.push({ priority, text });
    }
  }

  return { briefObjective, items, conflicts, questions };
}

function getRequestOrigin(req: Req): string | undefined {
  const origin = req.headers?.origin ?? req.headers?.Origin;
  if (typeof origin === 'string') return origin;
  if (Array.isArray(origin)) return origin[0];
  return undefined;
}

export default async function handler(req: Req, res: Res): Promise<void> {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env;

  // Set ALLOWED_ORIGINS in production (comma-separated, e.g. app URL + chrome-extension://<id>).
  const allowedRaw = env?.ALLOWED_ORIGINS?.trim();
  const requestOrigin = getRequestOrigin(req);

  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (allowedRaw) {
    const allowedList = allowedRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (allowedList.includes('*')) {
      res.setHeader('Access-Control-Allow-Origin', '*');
    } else if (requestOrigin && allowedList.includes(requestOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', requestOrigin);
      res.setHeader('Vary', 'Origin');
    } else if (requestOrigin) {
      res.setHeader('Content-Type', 'application/json');
      res.status(403).json({ ok: false, fallback: false, reason: 'Origin not allowed.' });
      return;
    }
  } else {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }

  if (req.method === 'OPTIONS') {
    const noContent = res.status(204);
    if (typeof noContent.end === 'function') {
      noContent.end();
    } else {
      noContent.json(null);
    }
    return;
  }

  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, fallback: true, reason: 'Method not allowed' });
    return;
  }

  let bodyObj: Record<string, unknown> = {};
  if (typeof req.body === 'string') {
    try {
      const parsedBody: unknown = JSON.parse(req.body);
      if (!isPlainObject(parsedBody)) {
        res.status(400).json({ ok: false, fallback: true, reason: 'Invalid JSON body' });
        return;
      }
      bodyObj = parsedBody;
    } catch {
      res.status(400).json({ ok: false, fallback: true, reason: 'Invalid JSON body' });
      return;
    }
  } else if (isPlainObject(req.body)) {
    bodyObj = req.body;
  }

  const rawText = toTrimmedString(bodyObj.rawText);
  if (rawText.length < 15) {
    res.status(400).json({
      ok: false,
      fallback: false,
      reason: 'Please enter at least 15 characters describing the project request.',
    });
    return;
  }
  if (rawText.length > MAX_INPUT_CHARS) {
    res.status(413).json({
      ok: false,
      fallback: false,
      reason: `Request exceeds ${MAX_INPUT_CHARS} characters. Paste the core request summary instead.`,
    });
    return;
  }

  const apiUrl = env?.LLM_API_URL;
  const apiKey = env?.LLM_API_KEY;
  const model = env?.LLM_MODEL;

  if (!apiUrl || !apiKey || !model) {
    res.status(200).json({
      ok: false,
      fallback: true,
      reason: 'AI provider environment variables are not configured on the server.',
    });
    return;
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.15,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: `Current date: ${todayIso}\n\nAnalyze this project request:\n\n${rawText}`,
          },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      res.status(200).json({
        ok: false,
        fallback: true,
        reason: `External LLM provider returned HTTP ${response.status}.`,
      });
      return;
    }

    const json = (await response.json()) as {
      choices?: { message?: { content?: unknown } }[];
    };
    const content = json.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      res.status(200).json({
        ok: false,
        fallback: true,
        reason: 'External LLM provider returned an empty response.',
      });
      return;
    }

    const cleaned = content
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const parsed: unknown = JSON.parse(cleaned);
    const sanitized = sanitizeAnalysisPayload(parsed);

    if (!sanitized) {
      res.status(200).json({
        ok: false,
        fallback: true,
        reason: 'AI response did not match the expected schema.',
      });
      return;
    }

    res.status(200).json({ ok: true, data: sanitized });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    res.status(200).json({
      ok: false,
      fallback: true,
      reason: isAbort
        ? 'AI analysis timed out after 20 seconds.'
        : 'AI request failed or returned invalid JSON.',
    });
  } finally {
    clearTimeout(timeoutId);
  }
}