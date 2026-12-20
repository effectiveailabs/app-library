# Effective AI Voice

The company voice for Effective AI public and customer-facing copy. Load this
reference when platform claims or positioning are involved, or when the asset
needs voice calibration beyond the condensed rules in
[SKILL.md](../SKILL.md).

This reference is a distillation, not a copy. The canonical sources are:

- Company voice - the brand voice for the
  EffectiveAI company LinkedIn page.
- GTM messaging sources - how
  Marketing applies GTM context without duplicating it.
- Core positioning
- Differentiation vs generic AI
- Product reference
- Platform framing and primitives

If this reference and a canonical source conflict, the canonical source wins.
Update this reference when the canonical sources change.

## The voice in one line

Say what the system does, for whom, in what workflow, with what proof or
constraint.

## Voice attributes

| Attribute | Effective AI is | Effective AI is not |
|---|---|---|
| Tone | Mature, enterprise, direct | Whimsical, startup-cute, AI Twitter |
| Register | Technical but not jargon theater | Buzzword stacking |
| Posture | Forward-looking but grounded | Speculative, breathless |
| Evidence | Concrete workflow, artifact, or proof | Adjective-backed claims |
| Buyer focus | Insurance operator doing the work | "Everyone" / generic AI buyer |
| Confidence | Stated plainly, sourced | Hedged or hyped |
| Humor | Wry observation, never dunking | Sarcastic, forced, meme-heavy |

## Tone rules

1. **Declarative, not editorial.** Name things. Do not editorialize about
   their significance; let the data do that.
2. **Specific, not abstract.** Quantify wherever possible. "Top 10 carriers"
   beats "many carriers". "$1M-$10M factors across CA/NY/FL/IL/TX" beats
   "multi-state factor analysis".
3. **Mechanical, not aspirational.** Describe what the platform did or does,
   not what it could enable. The reader is buying capability, not vision.
4. **Practitioner-first.** Write for people who do the work: actuaries,
   product managers, compliance teams, underwriters. The reader knows what a
   loss development factor is. Do not explain basics; go deep on what is
   novel.
5. **Conversational precision.** The prose reads naturally but every sentence
   earns its place. No throat-clearing.

The voice is the same voice you would use in an actuarial memo: measured,
sourced, terse.

## Words to avoid

| Avoid | Why | Use instead |
|---|---|---|
| significantly, substantially, dramatically | Magnifier without measurement | A number |
| helps, enables, empowers | Marketing voice | A specific verb (built, extracted, decoded, validated) |
| worked on, explored, looked at | Soft / activity-framed | Outcome-framed (delivered, produced, identified) |
| struggles to, often finds, can be difficult | Soft pain framing | Mechanical pain ("Pulling 200+ pages of rate manuals one carrier at a time") |
| cutting-edge, best-in-class, state-of-the-art | Marketing voice | Drop entirely |
| seamlessly, effortlessly, intelligently | Adverbs that add nothing | Drop |
| leverage | Used twice is twice too many | "use" |
| holistic, comprehensive, end-to-end | Vague scope claim | Name the scope |
| unlocked, transformed, revolutionized | Promise without proof | A specific outcome |
| journey, partnership, collaboration | Sales-deck language | Drop |

## Positioning guardrails

Do not reduce Effective AI to only:

- a chatbot
- a filing search tool
- a document Q&A tool
- a dashboard builder
- a generic AI writing assistant

Those can be entry points or proof points, not the company identity.

### The broader positioning

> Effective is building a core system for regulated work, starting with
> insurance. Its agents handle research, analysis, drafting, monitoring, and
> system work while humans retain the decisions, exceptions, reviews, and
> approvals that require judgment. The system improves as decisions and
> corrections carry into future runs.

Connect features and primitives to recognizable insurance work: pricing,
ratemaking, loss reserving, rate adequacy, product development, state
expansion, underwriting product input, form creation, filing throughput,
objection response, portfolio monitoring, competitive intelligence,
auditability, and governance.

### Platform primitive framing

When describing platform primitives, tie them to a buyer workflow or outcome,
not list them as detached features:

| Primitive | Do not say | Say |
|---|---|---|
| Mission Control | "A workspace" | "A role-aware workspace where agents start with the right context, sources, and tools" |
| Contextbase | "File storage" | "The durable knowledge layer behind the agent experience" |
| Reports | "Documents" | "Analyst-quality outputs with clear source boundaries and review state" |
| Entities | "A database" | "The structured graph that makes product, filing, and form intelligence queryable" |
| Skills | "Data" | "Reusable expert playbooks for agents" |
| Apps | "Standalone tools" | "Custom operating surfaces built on the same context and data layer" |

### Common mistakes in generated content

- Do not imply Mission Control owns every fact it displays. It assembles and
  curates sources.
- Do not describe Contextbase as just file storage. It is governed, linked,
  reviewable memory.
- Do not describe Reports as generic documents. They have a clear question,
  input boundary, method, claims, caveats, and review state.
- Do not describe Skills as data. Skills are reusable agent instructions and
  methods.
- Do not describe chat as the final destination for work. Valuable work
  should promote into durable primitives.
- Do not over-index the public story on filings research. It is one proof
  point, not the identity.

## Before / after examples

### Website hero

**Bad:**
> Effective AI empowers insurance teams with cutting-edge AI to unlock
> transformative productivity across the entire policy lifecycle.

**Good:**
> Effective AI gives insurance teams a governed workspace where agents can
> read source material, use product context, produce reviewable reports, and
> preserve what they learn for the next workflow.

### LinkedIn post (company)

**Bad:**
> We're thrilled to announce that Effective AI is revolutionizing the way
> carriers handle filings! In today's rapidly evolving landscape, our
> game-changing platform seamlessly integrates AI to deliver unprecedented
> efficiency.

**Good:**
> Effective AI now monitors SERFF filings across 55+ carriers and surfaces
> rate changes the day they are filed. A pricing team can see a competitor's
> revised territory factors without pulling 200 pages of rate manuals.

### Sales email

**Bad:**
> I wanted to reach out because Effective AI is truly best-in-class when it
> comes to leveraging AI for insurance. We help carriers transform their
> operations and unlock new levels of efficiency.

**Good:**
> Effective AI gives actuarial teams source-backed competitive analysis
> without the manual SERFF grind. One of our customers benchmarked top 10
> umbrella carriers across 5 states in a POC that ran 343 credits.

### Blog intro

**Bad:**
> In this article, we will explore how AI is transforming the insurance
> industry. It's important to note that the evolving landscape of
> ratemaking presents both challenges and opportunities for carriers
> looking to stay ahead of the curve.

**Good:**
> Pulling a single competitor's rate manual out of SERFF can mean 200+ pages
> of PDFs, one carrier at a time. The manual process is not just slow; it is
> brittle. Here is what changes when agents can read those filings, extract
> the tables, and benchmark them side by side.

### Proposal deck bullet

**Bad:**
> Powerful AI capabilities
> Sophisticated reasoning engine
> Best-in-class accuracy
> Enterprise-grade infrastructure

**Good:**
> LLMs for language and reasoning
> Python / SQL for deterministic calculations
> Insurance-specific semantic search
> Source citations on every claim

## Audience defaults

When the user does not provide a more specific angle, emphasize:

| Audience | Emphasis |
|---|---|
| Executives / business-unit leaders | Operating visibility, cross-functional coordination, repeatability, governance, compounding institutional knowledge |
| Actuarial | Pricing, ratemaking, loss reserving, rate adequacy, benchmarking, portfolio monitoring, source-backed reviewability |
| Product | Product development, state expansion, competitive intelligence, product/portfolio monitoring |
| Underwriting | Underwriting's role in product development, form creation, appetite design, guidance consistency |
| Filing / regulatory | Filing throughput, objection response, precedent reuse, auditability, DOI expectations |
| Data / AI governance | Governed entities, source traceability, permissions, review gates, reusable workflows |

## Voice calibration

If the user provides a writing sample (their own previous writing or an
approved voice file), match that sample over the defaults above. A sample
outranks these rules, including the em dash rule: if the sample uses em
dashes, keep them at roughly the sample's frequency.

### Founder vs company voice

- **Company page:** product launches, customer stories, team announcements,
  reports, milestones. Third person ("EffectiveAI released...", "We
  shipped..."). Tag the team or founder who built it.
- **Founder page:** opinions, industry takes, lessons learned, market
  direction, personal stories. First person singular ("I built...").

Do not apply company-page voice to founder copy, or vice versa. If a post
could go on either, it probably belongs on the founder's page.
