interface Req {
  method?: string;
  body?: unknown;
}
interface Res {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => { json: (data: unknown) => void };
}

const MAX_INPUT_CHARS = 8000;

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
      "priority": "Conflict | Blocker | Clarifier",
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
6. Always include Missing items if any of these are absent: Deliverables, Features, Timeline, Content/Brand ownership, Budget, DefinitionOfDone.`;

export default async function handler(req: Req, res: Res): Promise<void> {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, fallback: true, reason: 'Method not allowed' });
    return;
  }

  let bodyObj: { rawText?: unknown } = {};
  if (typeof req.body === 'string') {
    try {
      bodyObj = JSON.parse(req.body) as { rawText?: unknown };
    } catch {
      res.status(400).json({ ok: false, fallback: true, reason: 'Invalid JSON body' });
      return;
    }
  } else if (req.body && typeof req.body === 'object') {
    bodyObj = req.body as { rawText?: unknown };
  }

  const rawText = typeof bodyObj.rawText === 'string' ? bodyObj.rawText.trim() : '';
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

  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env;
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
      choices?: { message?: { content?: string } }[];
    };
    const content = json.choices?.[0]?.message?.content;
    if (!content) {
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
    res.status(200).json({ ok: true, data: parsed });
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