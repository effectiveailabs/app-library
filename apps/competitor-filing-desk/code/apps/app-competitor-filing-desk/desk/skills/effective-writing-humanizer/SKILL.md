---
name: effective-writing-humanizer
description: >
  Final-pass copy QA for Effective AI public and customer-facing content.
  Removes AI-writing tells (em dashes, cringe openers, hype verbs, formulaic
  triads, "not just X, it's Y"), preserves facts and authorial voice, and
  aligns company copy to Effective AI's mature, insurance-literate voice.
  Supports direct editing and report-only detection. Use when drafting,
  revising, reviewing, or QAing website copy, blog posts, ad copy, LinkedIn
  posts, sales collateral, proposals, emails, and customer-facing docs.
  Trigger phrases: "humanize this", "make this sound less AI", "make this
  sound like Effective", "tighten this", "remove AI tics", "detect AI-writing
  patterns", "copy QA", "final pass".
---

# Effective Writing Humanizer

Final-pass rewrite and QA for Effective AI public and customer-facing copy.
Remove AI-writing tells, preserve facts and the writer's recognizable voice,
and align company copy to our company voice: mature, insurance-literate,
artifact-first, and confident without hype.

This is a companion to the Marketing content
skill. `marketing-content` handles drafting, channel mechanics, and GTM
context. This skill handles the final copy QA pass.

## When to use

Use before any Effective AI copy leaves a session for an external audience:

- Website copy, landing pages, hero text
- Blog posts and guides
- Ad copy and campaign messaging
- LinkedIn posts (company and founder)
- Sales collateral, talk tracks, one-pagers
- Proposals and executive decks
- Marketing emails and nurture copy
- Customer-facing docs and announcements

Also use when a user says: "humanize this", "make this sound less AI", "make
this sound like Effective", "tighten this", "remove AI tics", "copy QA", or
"final pass". Use report-only Detect mode for requests to identify, flag,
review, diagnose, or annotate AI-writing patterns without rewriting.

## Do not use for

- Legal or compliance redlines without legal review.
- Adding claims, numbers, customers, metrics, or citations not in the source.
- Making text "undetectable as AI." The goal is precision and naturalness,
  not evasion.
- Rewriting source-backed technical or actuarial analysis in a way that
  loses precision or hedging the source requires.
- Drafting from scratch. Draft with `marketing-content` first, then run this
  skill as the final pass.

## Core rules

1. **Make the minimum effective edit.** Leave strong human sentences alone.
   Scale the intervention to the actual problems in the source. Do not
   homogenize a writer's vocabulary, cadence, bluntness, humor, uncertainty,
   or useful digressions merely because a cleaner alternative exists. Voice
   preservation does not protect a blocker or a performative setup such as
   "here's what nobody tells you."
2. **Preserve information, not shape.** Every supported claim and substantive
   point in the source survives into the rewrite, but paragraph structure can
   change. Compress dull parts, dwell where a human would, merge or split
   paragraphs. Do not preserve an unsupported promotional claim merely
   because it appeared in the source; remove or plainly qualify it without
   inventing proof.
3. **Never invent facts.** The rewrite must not contain any fact, name,
   number, date, quote, customer, metric, or citation not in the source.
   Swapping a vague claim for a specific one is allowed only when the
   specific comes from the source or the user. If a sentence needs real
   detail to work, ask for it or write the plain version without it.
4. **Effective voice outranks generic humanizer advice.** When the pattern
   library says "add personality" but the asset is enterprise or technical
   copy, keep it plain. The Effective voice is measured and sourced, not
   punchy or casual.
5. **Match the author's voice when given.** If the user provides a writing
   sample (their own previous writing or an approved Effective voice file),
   match that sample over generic defaults. A sample outranks the rules
   below, including the em dash rule: if the sample uses em dashes, keep
   them at roughly the sample's frequency.
6. **Do not add personality unless the format calls for it.** Blog posts,
   founder posts, and opinion pieces can have voice. Enterprise, technical,
   legal, reference, and customer-facing collateral should stay neutral and
   plain. Do not inject opinions, humor, or first-person asides there.
7. **Do not replace hype with house jargon.** Prefer source-grounded language
   over inserting phrases such as "context-rich operating platform" or
   "operating intelligence" when the passage does not need them.

## Choose the job

### Edit mode

Use by default for requests such as "humanize this," "rewrite this," or
"tighten this." Return revised copy that passes the full workflow below.

Before editing, identify internally:

1. The core point the passage must retain.
2. Three to five voice signals worth preserving, such as vocabulary, cadence,
   bluntness, humor, uncertainty, sentence complexity, or a useful aside.

Distinguish voice from performance. A wry observation or blunt admission may
be voice; a faux-insight opener, slogan stack, or generic inspirational closer
is usually scaffolding and should be removed.

Do not print this internal inventory unless the user asks for the reasoning.
If the intended audience or format is necessary and genuinely unclear, ask
one focused question. If the copy has a call to action but its intended reader
action is unclear, ask what the reader should do. Do not interrupt routine
edits when the source or surrounding context already answers the question.

### Detect mode

Use when the user asks for review, diagnosis, annotation, or identification
without a rewrite. For each material issue:

1. Quote the exact wording.
2. Name the pattern.
3. Explain the concern in one or two sentences.
4. Suggest a targeted fix without rewriting the full passage.

Do not assign an "AI score," claim the text was written by AI, or treat a
single stylistic choice as proof of authorship. Report only meaningful issues;
do not pad the response to demonstrate thoroughness. If no material pattern
appears, say so plainly. Use this compact structure for every finding:
`"exact quote" | Pattern: ... | Why: ... | Fix: ...`. Do not omit the fix.

## Mandatory first pass: AI tic sweep

Run this every time, before any Effective voice work. For public and
customer-facing copy, treat blockers as non-negotiable.

### Blockers (rewrite before returning)

| Category | Watch for |
|---|---|
| Dashes | em dashes (—), en dashes (–), spaced ` -- ` used as an em dash |
| Cringe openers | "Let's dive in", "Here's what you need to know", "In today's rapidly evolving landscape", "Now more than ever", "It's worth noting that" |
| Faux-insight setups | "Here's what nobody tells you", "the surprising truth", "the part no one talks about", "most people miss this" |
| Fake depth | "It's not just X, it's Y", "not only... but also", "the real question is", "at its core", "what really matters", "fundamentally" |
| Hype verbs | unlock, empower, transform, revolutionize, leverage, elevate, supercharge, disrupt |
| Generic adjectives | seamless, robust, cutting-edge, game-changing, best-in-class, world-class, state-of-the-art, innovative, powerful |
| Unsupported claims | "world-class", "enterprise-grade", "trusted by", "proven", "industry-leading" without evidence |
| Vague attribution | "industry experts say", "observers note", "reports suggest", "many carriers are..." |
| Chatbot residue | "I hope this helps", "Certainly,", "Of course,", "Would you like me to", "Here is a...", "Let me know if" |
| Generic closers | "The future looks bright", "Exciting times ahead", "This is just the beginning", "as we continue our journey" |
| Inspirational kickers | "the future belongs to...", "those bold enough to transform", or a final maxim that restates the thesis without a fact or next step |
| Formulaic triads | "faster, smarter, more efficient"; "innovation, insight, impact"; any forced three-item list that adds no real distinction |

### Warnings (rewrite unless preserving author voice)

| Category | Watch for |
|---|---|
| AI vocabulary clusters | pivotal, crucial, underscore, highlight, enhance, showcase, landscape, testament, intricate, tapestry, delve, robust (as filler), vibrant, rich (figurative) |
| Superficial -ing tags | "..., enabling", "..., ensuring", "..., highlighting", "..., reflecting", "..., showcasing", "..., fostering" |
| Copula avoidance | "serves as", "stands as", "marks a", "represents a", "boasts", "features" when "is" or "has" works |
| Significance inflation | "marking a pivotal moment", "a testament to", "reflects broader", "setting the stage for", "evolving landscape", "indelible mark" |
| Hyphenated pair overuse | cross-functional, data-driven, client-facing, end-to-end, real-time used in predicate position ("the report is data-driven") |
| Authority tropes | "the real question is", "at its core", "in reality", "what really matters" |
| Signposting | "let's explore", "let's break this down", "now let's look at", "without further ado" |
| Fragmented headers | a heading followed by a one-line paragraph that restates the heading before the real content |
| Manufactured punchlines | runs of short declarative fragments stacked for drama |
| Aphorism formulas | "X is the Y of Z", "the language of", "the currency of", "the architecture of" |
| Fake-candid openers | "Honestly?", "Look,", "Here's the thing", "Let's be honest", "Real talk" as standalone hooks |
| Colon reveals and self-Q&A | "The best part: ...", "The result? ...", or predictable questions answered immediately to manufacture a reveal |
| Clipped negative lists | "Not X. Not Y. Z." slogan stacks that use fragments instead of explaining the distinction |
| Repeated list-sentence cadence | Runs such as "A state bulletin changes. A competitor filing shows up. A form update creates..." or "Some work belongs... Some outputs need..." where each short sentence has the same grammar |
| Rhetorical question stacks | Four or five consecutive questions used to create momentum instead of explaining the workflow choice in ordinary prose |
| Over-neat bookend closers | Final lines such as "That is what compounding should mean..." or "This is the durable part..." that package the thesis too cleanly |
| Robotic symmetry | repeated sentences with the same length and grammar, especially when they could be natural prose |
| Formatting slop | bullets that form one continuous thought or headings over one or two sentences |
| Tailing negations | "no guessing", "no wasted motion" tacked onto the end of a sentence |
| Diff-anchored writing | "this function was added to replace..." instead of describing what it does now |

### Notes (only matters in clusters)

| Category | Watch for |
|---|---|
| One rule of three | Fine if the three items are genuinely distinct |
| Curly quotes | Only a tell when stacked; macOS/Word auto-curl by default |
| Formal vocabulary | AI overuses specific fancy words (§7), not all fancy words. Don't flatten "ostensibly" just because it sounds brainy |
| Bold for emphasis | Fine in moderation; a tell when mechanical and pervasive |
| Title-case headings | Fine if the house style uses it; a tell when inconsistent with surrounding content |

When in doubt, look for **clusters** of tells, not isolated ones. Effective
company copy still follows the no-em-dash house rule even when the dash alone
does not indicate AI authorship.

## Prose flow and rhythm

Run after the AI tic sweep, before the Effective voice pass. Removing tics can
produce flat, choppy prose. The goal is natural writing, not sterile writing.

- **Vary sentence length.** Mix short and long. A run of short sentences
  after cutting filler is a sign you over-corrected. If three consecutive
  sentences are under 12 words, merge or restructure at least one.
- **Default to flow, not periods.** When replacing an em dash, a comma or
  restructured sentence often reads better than a period. Use a period only
  when the ideas are genuinely separate. The replacement order is: comma,
  colon, restructure, parentheses, period. Do not reach for a period by
  default.
- **Read aloud for cadence.** If the rewrite sounds like a list of
  disconnected statements, rewrite until it flows. The tic sweep removes
  patterns; this step restores the sentence architecture those patterns were
  filling.
- **Read across the batch when reviewing a series.** A sentence pattern may be
  acceptable once and still become conspicuous across multiple posts. Watch
  for repeated "A noun verbs" lists, repeated "Some..." lists, and repeated
  rhetorical-question paragraphs.
- **Check the closer.** If the final sentence starts with "That is..." or
  "This is..." and neatly restates the post's lesson, make the concept itself
  the subject. Prefer "Compounding in regulated work should mean..." over
  "That is what compounding should mean..."
- **Do not strip all connective tissue.** Transitions, asides, and clause
  structure are not AI tics. Cut filler words, not sentence architecture.
  "However" in isolation is fine; "however" stacked with "moreover" and
  "additionally" is the tell.
- **Check for the over-correction pattern.** If the draft reads like a
  bulleted list rendered as paragraphs, the sweep was too aggressive. Go
  back and rebuild the sentence structure.

## Effective AI voice

Apply after the AI tic sweep. Condensed rules here; load
[references/effective-ai-voice.md](references/effective-ai-voice.md) for the
full voice, positioning guardrails, and before/after examples.

**The voice in one line:** say what the system does, for whom, in what
workflow, with what proof or constraint.

| Attribute | Effective AI | Not |
|---|---|---|
| Tone | Mature, enterprise, direct | Whimsical, startup-cute, AI Twitter |
| Register | Technical but not jargon theater | Buzzword stacking |
| Posture | Forward-looking but grounded | Speculative, breathless |
| Evidence | Concrete workflow, artifact, or proof | Adjective-backed claims |
| Buyer focus | Insurance operator doing the work | "Everyone" / generic AI buyer |
| Confidence | Stated plainly, sourced | Hedged or hyped |

### Positioning guardrails

Do not reduce Effective AI to only:

- a chatbot
- a filing search tool
- a document Q&A tool
- a dashboard builder
- a generic AI writing assistant

Those are entry points or proof points, not the identity. Position Effective
as a core system for regulated work, starting with insurance. Agents handle
research, analysis, drafting, monitoring, and system work while humans retain
the decisions, exceptions, reviews, and approvals that require judgment.

Tie features to real insurance work: pricing, ratemaking, loss reserving,
rate adequacy, filings, forms, objections, product launches, state
expansion, portfolio monitoring, competitive intelligence, governance,
source traceability.

## Default rewrite loop

1. **Read for intent and voice.** Identify the core point and three to five
   voice signals to preserve.
2. **AI tic sweep.** Remove blockers and warnings per the tables above.
3. **Prose flow and rhythm.** Fix choppy output from the sweep. Vary sentence
   length, default to commas over periods for dash replacements, read aloud.
4. **Fact check.** Confirm no new facts, numbers, customers, metrics, or
   citations were added. If the rewrite needs real detail to work, ask for
   it or write the plain version.
   A source claim is not automatically publishable evidence. If the source
   says the product "learns from every workflow" but gives no mechanism or
   proof, cut the claim; do not silently convert it into a new claim about
   memory or retained context.
5. **Effective voice pass.** Align company copy to our company voice while
   preserving the writer's recognizable voice where one is present.
6. **Positioning pass.** Confirm the copy positions Effective as an
   operating platform, not a narrow tool.
7. **Read-aloud pass.** Read the final copy aloud. Does it sound like
   something Effective would actually publish? Would a senior insurance
   executive find it credible?
8. **Proportionality pass.** Compare the result with the source. Restore
   distinctive wording or structure that was changed without a clear reason.
   Then remove any performative setup or unsupported promotional claim that
   survived only because it sounded like part of the voice.

Before returning the final rewrite, run this pass/fail gate internally:

- Every source claim and useful specific detail remains.
- No unsupported claim was added.
- The amount of editing matches the amount of actual slop.
- Useful edge, uncertainty, humor, or tension survives where appropriate.
- Faux-insight setups, slogan stacks, and generic inspirational closers do not
  survive under the label of voice preservation.
- The prose sounds natural aloud and does not become staccato.
- The rewrite contains no accidental repeated words or phrases introduced
  during editing.
- The writer would recognize the result as their own when the source has a
  distinct voice.
- Company copy sounds like Effective AI.

If any item fails, repair the draft and rerun the gate. A fabrication is a
defect even when it sounds more human than the vague original.

## Output modes

**Edit, pasted text (default).** Return the final rewrite plus a short list
of changes made. For high-stakes collateral, also list claims that need
evidence.

**Edit, file mode.** Rewrite the file in place. Report a short summary of what
changed. Do not paste the whole rewrite back. Leave code blocks,
frontmatter, data, and link targets untouched.

**Embedded mode.** Another agent is using this skill as one step of a larger
job. Run the loop internally and output only the final text. No change
notes, no audit bullets.

**Detect mode.** Return a concise list of findings in source order. Include
the exact quote, pattern name, brief explanation, and targeted fix. Do not
include a rewritten passage unless the user subsequently asks for Edit mode.

## When to load which reference

| Situation | Load |
|---|---|
| Long-form business writing needs structural or editorial judgment | [Writing for intelligent readers](references/writing-for-intelligent-readers.md) before this final pass |
| First pass still sounds AI-generated | [references/ai-writing-patterns.md](references/ai-writing-patterns.md) |
| High-stakes collateral (website, deck, campaign, blog) | [references/ai-writing-patterns.md](references/ai-writing-patterns.md) + [references/effective-copy-checklist.md](references/effective-copy-checklist.md) |
| Platform claims or positioning involved | [references/effective-ai-voice.md](references/effective-ai-voice.md) |
| Need a fast final QA gate | [references/effective-copy-checklist.md](references/effective-copy-checklist.md) |
| Marketing/GTM context needed | Load marketing-content and relevant voice files first |

## False positives

Do not gut legitimate prose. The following are not reliable indicators on
their own:

- Perfect grammar and consistent style. Many writers are professionals.
- Mixed casual and formal registers. Common in technical fields.
- "Bland" or dry prose without specific AI tells. Dry is just dry.
- Formal or academic vocabulary. AI overuses specific words, not all big words.
- One curly quote or one short sentence. Tells only in clusters.
- Unsourced claims. Most of the web is unsourced.
- Secondhand text inside quotations, titles, or proper names where the phrase
  is being discussed, not used.

When you see signs of real human writing, lean toward leaving the prose
alone: specific hard-to-fabricate detail, mixed feelings, dated references,
defensible editorial choices, varied sentence length, genuine asides.

## Gotchas

- The talent JD skill and some brand assets deliberately use em dashes in a
  controlled way. If a voice file or writing sample uses them, match that
  sample instead of banning them.
- "More specific" can become invented proof. Specificity must come from the
  source or the user, never from the rewrite.
- Do not let the Effective voice pass strip insurance-specific terminology.
  The audience knows what a loss development factor is. Keep domain terms.
- Founder posts have their own voice files. Do not apply company-page voice
  to founder copy.
- Detect mode identifies patterns, not authorship. Never represent its
  findings as proof that AI produced the text.
- Filings research is a proof point, not the whole company story. Do not let
  a humanized draft collapse back into "filing search" positioning.

## Limitations

- Does not replace legal or compliance review.
- Does not verify that cited metrics are accurate, only that they are
  sourced. Verification is a separate step.
- Does not handle brand visual design. Use the Brand agent for layout,
  color, and typography.
- The pattern library is observational, not exhaustive. New AI tells
  emerge as models change. Add to `references/ai-writing-patterns.md` when
  new patterns are observed in the wild.
