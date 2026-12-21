<p align="center"><img src="./public/logo.jpg" alt="BriefReady Logo" width="260" /></p>

# BriefReady

**No Evidence, No Fact.**  
An evidence-backed project scoping workspace that turns messy client emails, chats, and briefs into source-quoted audits, contradiction reports, editable checklists, and prioritized clarifying questions — built for **CodeWarriors India 2026** (We Code Coders) by team **Prompt Engineers**.

---

## Why BriefReady?

Client requests rarely arrive complete. Freelancers and agencies lose time to vague adjectives (*"clean, modern, unique"*), hidden contradictions (*guest checkout vs. mandatory login*, *launch deadline vs. 30-day minimum build*), and unfinalized choices (*"I'll decide the payment provider later"*).

BriefReady separates **what the client actually wrote** from **assumptions**, locks the original text as read-only evidence, and never promotes guesses to confirmed facts.

---

## Core Features

* **Evidence-Linked Audit (`Audit` tab)**
  * Classifies deliverables, features, timeline, content/assets, budget, and definition of done as **Confirmed**, **Unclear**, or **Missing** with independent **Confidence** badges (`High`, `Medium`, `Low`).
  * Clicking any quote chip scrolls to and highlights the exact substring inside the locked **Original Request** panel.
* **Generalized Contradiction Detection (6 Checks)**
  * Conflicting page counts or quantity limits (respects explicit revisions like *"actually"* / *"instead"* and compatible subsets)
  * Guest checkout / no-account ordering vs. mandatory login before purchase
  * Unique / original design asks vs. exact clone / replica requests (including within the same sentence)
  * Target launch date (evaluated dynamically against today's date) vs. stated minimum build duration
  * Static / no-backend constraints vs. dynamic requirements (auth, payments, database, order tracking)
  * Tight budget ceilings vs. heavy scope asks (enterprise security, AI recommendations, unlimited listings)
* **Undecided & Vague-Wording Extraction**
  * Parses deferred decisions (*"haven't finalized X, Y, or Z"*, *"decide later"*, *"TBD"*, *"pending"*) into individual **Missing** items with source quotes.
  * Flags subjective wording (*"modern"*, *"clean"*, *"unique"*, *"enterprise-level"*, *"unlimited"*, *"immediately"*) instead of accepting it as confirmed scope.
* **Editable Brief & Checklist (`Brief & Checklist` tab)**
  * Tracks **Brief Readiness** percentage and keeps unresolved fields clearly marked **To be confirmed**.
  * Uses provenance tags (`Source`, `AI Suggestion`, `User Provided`, `Scope Change`) so manual edits never overwrite the original client text.
  * One-click **Copy Markdown** and **Export .md** (`briefready-project-brief.md`).
* **Prioritized Client Questions (`Client Questions` tab)**
  * Sorts questions from **Conflict → Blocker → Clarifier** with varied, natural phrasing tailored to the request.
  * Checkbox selection, inline editing, and **Copy Selected** ready to send back to the client.
* **Dual Theme Workspace**
  * **Light Mode:** Crisp daylight architectural canvas (`#F8FAFC`) with frosted white cards and high-contrast slate/sky/teal typography.
  * **Dark Mode:** Matte studio aesthetic with isometric geometry, glowing coral-amber lighting, and cyan accents.
  * Preference persists in `localStorage` (`briefready_theme`).

---

## Analysis Modes & Privacy

1. **AI Semantic Mode** — Sends only the pasted request text (15–8,000 characters) through the stateless serverless proxy (`/api/analyze`) to an OpenAI-compatible LLM endpoint. Returns verbatim quotes only; the client verifies and resolves offsets locally. If the proxy is unconfigured, times out, or returns invalid JSON, BriefReady automatically falls back to local analysis with a clear banner and **Retry AI** action.
2. **Basic Local Mode** — Runs **100% in the browser** with zero network requests using deterministic rules, synonym-rich contradiction checks, date math, deferred-item parsing, and varied phrasing templates.

* **Client-side storage only:** Drafts, edits, and checklist state stay in browser `localStorage`. No server database is used.
* **One-click reset:** Use **Delete Local Data** in the header to permanently clear saved state.

---

## Built-in Sample Presets

* **Vague Website** — Minimal prompt testing missing scope and vague style detection.
* **Conflicting Scope** — Page-limit contradiction with delayed brand assets.
* **Urgent E-Commerce** — Multi-conflict stress test (clone vs. unique, launch deadline vs. 30-day build, guest vs. login checkout, low budget vs. heavy scope, undecided payment provider/brand/categories/audience).
* **Well-Scoped Project** — Clean baseline confirming high-confidence extraction.

---

## Local Development

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
```

### Enabling AI Semantic Mode (Optional)

Set these environment variables on your host (Vercel → Project Settings → Environment Variables) and redeploy:

* `LLM_API_URL` — OpenAI-compatible chat completions endpoint URL
* `LLM_API_KEY` — Server-side API key (never exposed to the browser)
* `LLM_MODEL` — Model identifier supported by your provider

Without these variables, BriefReady remains fully usable in **Basic Local Mode**.

---

## Round 3 Roadmap

* **Context-Aware Contradiction Refinement** — Deeper detection distinguishing compatible subsets and explicit client revisions from true conflicts.
* **Meaningful Scope Change Detection** — Highlighting real scope additions when editing briefs while ignoring typo fixes and harmless rephrasing.
* **Manifest V3 Gmail Shortcut Extension** — One-click button on an open email to send only that thread into BriefReady without Gmail API, OAuth, or background inbox scanning.

---

## Team — Prompt Engineers

* **Vedant Badgujar** (`@CuratedChaos`) — Backend, AI/API integration, security & QA
* **Shrushti** — Frontend, UI/UX, accessibility & documentation
* **Sanskruti** — Validation logic, testing & QA