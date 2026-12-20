# AI Writing Patterns

Detailed pattern library for detecting and removing AI-writing tells. Load
this reference when the first-pass AI tic sweep in [SKILL.md](../SKILL.md)
still leaves copy sounding AI-generated, or for high-stakes collateral.

Adapted from the Blader Humanizer skill (`github.com/blader/humanizer`) and
Wikipedia's [Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing),
maintained by WikiProject AI Cleanup. The patterns are observational, not
exhaustive. New tells emerge as models change.

Each pattern has: the tell, why it matters, and a before/after.

## How to use this reference

- Do not run every pattern mechanically. Read the copy, identify clusters of
  tells, then rewrite.
- A single tell in isolation is rarely a problem. Clusters are the signal.
- The Effective AI voice (see [effective-ai-voice.md](effective-ai-voice.md))
  outranks generic humanizer defaults. When in conflict, keep Effective
  positioning and tone.
- Never invent facts to make a rewrite sound more specific. Specificity must
  come from the source or the user.

---

## Content patterns

### 1. Undue emphasis on significance, legacy, and broader trends

**Words to watch:** stands/serves as, is a testament/reminder, a
vital/significant/crucial/pivotal/key role/moment, underscores/highlights its
importance/significance, reflects broader, symbolizing its
ongoing/enduring/lasting, contributing to the, setting the stage for,
marking/shaping the, represents/marks a shift, key turning point, evolving
landscape, focal point, indelible mark, deeply rooted.

**Why:** LLM writing puffs up importance by adding statements about how
arbitrary aspects represent or contribute to a broader topic.

**Before:**
> The Statistical Institute of Catalonia was officially established in 1989,
> marking a pivotal moment in the evolution of regional statistics in Spain.
> This initiative was part of a broader movement across Spain to decentralize
> administrative functions and enhance regional governance.

**After:**
> The Statistical Institute of Catalonia was established in 1989, part of a
> wider decentralization of administrative functions in Spain.

### 2. Undue emphasis on notability and media coverage

**Words to watch:** independent coverage, local/regional/national media
outlets, written by a leading expert, active social media presence.

**Why:** LLMs hit readers over the head with claims of notability, often
listing sources without context.

**Before:**
> Her views have been cited in The New York Times, BBC, Financial Times, and
> The Hindu. She maintains an active social media presence with over 500,000
> followers.

**After:**
> Her views have been cited in The New York Times and the BBC.

If the source gives real context for one citation (what she said and where),
keep that one and drop the rest of the list. Do not invent context to make
the trimmed version sound better.

### 3. Superficial analyses with -ing endings

**Words to watch:** highlighting/underscoring/emphasizing..., ensuring...,
reflecting/symbolizing..., contributing to..., cultivating/fostering...,
encompassing..., showcasing...

**Why:** AI chatbots tack present participle ("-ing") phrases onto sentences
to add fake depth.

**Before:**
> The temple's color palette of blue, green, and gold resonates with the
> region's natural beauty, symbolizing Texas bluebonnets, the Gulf of Mexico,
> and the diverse Texan landscapes, reflecting the community's deep
> connection to the land.

**After:**
> The temple is painted blue, green, and gold, colors meant to evoke Texas
> bluebonnets and the Gulf of Mexico.

### 4. Promotional and advertisement-like language

**Words to watch:** boasts a, vibrant, rich (figurative), profound, enhancing
its, showcasing, exemplifies, commitment to, natural beauty, nestled, in the
heart of, groundbreaking (figurative), renowned, breathtaking, must-visit,
stunning.

**Why:** LLMs have trouble keeping a neutral tone, especially for
"cultural heritage" or company description topics.

**Before:**
> Nestled within the breathtaking region of Gonder in Ethiopia, Alamata Raya
> Kobo stands as a vibrant town with a rich cultural heritage and stunning
> natural beauty.

**After:**
> Alamata Raya Kobo is a town in the Gonder region of Ethiopia.

### 5. Vague attributions and weasel words

**Words to watch:** Industry reports, Observers have cited, Experts argue,
Some critics argue, several sources/publications (when few cited).

**Why:** AI chatbots attribute opinions to vague authorities without specific
sources.

**Before:**
> Due to its unique characteristics, the Haolai River is of interest to
> researchers and conservationists. Experts believe it plays a crucial role
> in the regional ecosystem.

**After:**
> Researchers and conservationists study the Haolai River for its unusual
> characteristics.

If a real source exists, name it. Never invent one to make a sentence sound
sourced; an unsupported claim gets cut, not decorated.

### 6. Outline-like "Challenges and Future Prospects" sections

**Words to watch:** Despite its... faces several challenges..., Despite these
challenges, Challenges and Legacy, Future Outlook.

**Why:** Many LLM-generated articles include formulaic "Challenges" sections
that begin with "Despite its [positive words], [subject] faces challenges..."
and end with vague optimism.

**Before:**
> Despite its industrial prosperity, Korattur faces challenges typical of
> urban areas, including traffic congestion and water scarcity. Despite these
> challenges, with its strategic location and ongoing initiatives, Korattur
> continues to thrive as an integral part of Chennai's growth.

**After:**
> Korattur has recurring traffic congestion and water shortages.

---

## Language and grammar patterns

### 7. Overused "AI vocabulary" words

**High-frequency AI words:** Actually, additionally, align with, crucial,
delve, emphasizing, enduring, enhance, fostering, garner, highlight (verb),
interplay, intricate/intricacies, key (as adjective), landscape (abstract
noun), pivotal, showcase, tapestry (abstract noun), testament, underscore
(verb), valuable, vibrant.

**Why:** These words appear far more frequently in post-2023 text. They
often co-occur: where there is one, there are likely others.

**Before:**
> Additionally, a distinctive feature of Somali cuisine is the incorporation
> of camel meat. An enduring testament to Italian colonial influence is the
> widespread adoption of pasta in the local culinary landscape, showcasing
> how these dishes have integrated into the traditional diet.

**After:**
> Somali cuisine also includes camel meat, which is considered a delicacy.
> Pasta dishes, introduced during Italian colonization, remain common,
> especially in the south.

### 8. Avoidance of "is"/"are" (copula avoidance)

**Words to watch:** serves as/stands as/marks/represents [a],
boasts/features/offers [a], refers to.

**Why:** LLMs substitute elaborate constructions for simple copulas. A
study documented over 10% decrease in "is/are" usage in academic writing in
2023.

**Before:**
> Gallery 825 serves as LAAA's exhibition space for contemporary art. The
> gallery features four separate spaces and boasts over 3,000 square feet.

**After:**
> Gallery 825 is LAAA's exhibition space for contemporary art. The gallery
> has four rooms totaling 3,000 square feet.

### 9. Negative parallelisms and tailing negations

**Why:** Constructions like "Not only...but..." or "It's not just about...,
it's..." are overused. So are clipped tailing-negation fragments such as "no
guessing" or "no wasted motion" tacked onto the end of a sentence.

**Before:**
> It's not just about the beat riding under the vocals; it's part of the
> aggression and atmosphere. It's not merely a song, it's a statement.

**After:**
> The heavy beat adds to the aggressive tone.

**Before (tailing negation):**
> The options come from the selected item, no guessing.

**After:**
> The options come from the selected item without forcing the user to guess.

### 10. Rule of three overuse

**Why:** LLMs force ideas into groups of three to appear comprehensive.

**Before:**
> The event features keynote sessions, panel discussions, and networking
> opportunities. Attendees can expect innovation, inspiration, and industry
> insights.

**After:**
> The event includes talks and panels. There's also time for informal
> networking between sessions.

### 11. Elegant variation (synonym cycling)

**Why:** AI has repetition-penalty code causing excessive synonym
substitution.

**Before:**
> The protagonist faces many challenges. The main character must overcome
> obstacles. The central figure eventually triumphs. The hero returns home.

**After:**
> The protagonist faces many challenges but eventually triumphs and returns
> home.

For Effective copy: use one term consistently for platform primitives
(Mission Control, Contextbase, Product Library). Do not rotate synonyms for
governed names.

### 12. False ranges

**Why:** LLMs use "from X to Y" constructions where X and Y aren't on a
meaningful scale.

**Before:**
> Our journey through the universe has taken us from the singularity of the
> Big Bang to the grand cosmic web, from the birth and death of stars to the
> enigmatic dance of dark matter.

**After:**
> The book covers the Big Bang, star formation, and current theories about
> dark matter.

### 13. Passive voice and subjectless fragments

**Why:** LLMs often hide the actor or drop the subject entirely with lines
like "No configuration file needed" or "The results are preserved
automatically." Rewrite when active voice makes the sentence clearer.

**Before:**
> No configuration file needed. The results are preserved automatically.

**After:**
> You do not need a configuration file. The system preserves the results
> automatically.

---

## Style patterns

### 14. Em dashes and en dashes: cut them

**Rule:** The final rewrite contains no em dashes (—) or en dashes (–). The
em dash is one of the most reliable AI tells, so treat this as a hard
constraint for Effective public copy.

**Replacement order (do not default to periods):** comma (a tight aside),
colon (introducing an explanation), restructure the sentence, parentheses
(a true aside), period (start a new sentence, only when ideas are genuinely
separate). Reaching for a period by default produces choppy, staccato prose.
If replacing an em dash with a period creates a third short sentence in a row,
use a comma or restructure instead.

Also catch spaced em dashes (` — `) and double hyphens (` -- `) used the same
way.

**Before:**
> The term is primarily promoted by Dutch institutions—not by the people
> themselves. You don't say "Netherlands, Europe" as an address—yet this
> mislabeling continues—even in official documents.

**After:**
> The term is primarily promoted by Dutch institutions, not by the people
> themselves. You don't say "Netherlands, Europe" as an address, yet this
> mislabeling continues in official documents.

**Exception:** A user-provided writing sample or approved voice file that uses
em dashes overrides this rule. Match the sample's frequency instead of
banning them. Some Effective assets (talent JDs) deliberately use dashes.

Before returning the final rewrite, scan it for `—` and `–`. Any hit means
the draft isn't done (unless the exception applies). Then read the rewritten
passage aloud: if it sounds choppy or like a list of disconnected statements,
go back and rebuild the sentence structure using commas and colons instead of
periods.

### 15. Overuse of boldface

**Why:** AI chatbots emphasize phrases in boldface mechanically.

**Before:**
> It blends **OKRs (Objectives and Key Results)**, **KPIs (Key Performance
> Indicators)**, and visual strategy tools such as the **Business Model
> Canvas (BMC)** and **Balanced Scorecard (BSC)**.

**After:**
> It blends OKRs, KPIs, and visual strategy tools like the Business Model
> Canvas and Balanced Scorecard.

### 16. Inline-header vertical lists

**Why:** AI outputs lists where items start with bolded headers followed by
colons.

**Before:**
> - **User Experience:** The user experience has been significantly improved
>   with a new interface.
> - **Performance:** Performance has been enhanced through optimized
>   algorithms.
> - **Security:** Security has been strengthened with end-to-end encryption.

**After:**
> The update improves the interface, speeds up load times through optimized
> algorithms, and adds end-to-end encryption.

### 17. Title case in headings

**Why:** AI chatbots capitalize all main words in headings.

**Before:**
> ## Strategic Negotiations And Global Partnerships

**After:**
> ## Strategic negotiations and global partnerships

Follow the Effective house style for the asset. If the surrounding content
uses sentence case, match it.

### 18. Emojis

**Why:** AI chatbots often decorate headings or bullet points with emojis.

**Before:**
> 🚀 **Launch Phase:** The product launches in Q3
> 💡 **Key Insight:** Users prefer simplicity
> ✅ **Next Steps:** Schedule follow-up meeting

**After:**
> The product launches in Q3. User research showed a preference for
> simplicity. Next step: schedule a follow-up meeting.

### 19. Curly quotation marks

**Why:** ChatGPT uses curly quotes ("...") instead of straight quotes
("...").

**Before:**
> He said "the project is on track" but others disagreed.

**After:**
> He said "the project is on track" but others disagreed.

Only a tell when stacked with others; macOS, Word, and Google Docs auto-curl
by default.

---

## Communication patterns

### 20. Collaborative communication artifacts

**Words to watch:** I hope this helps, Of course!, Certainly!, You're
absolutely right!, Would you like..., Want me to...?, Should I continue?, let
me know, here is a...

**Why:** Text meant as chatbot correspondence gets pasted as content.

**Before:**
> Here is an overview of the French Revolution. I hope this helps! Let me
> know if you'd like me to expand on any section.

**After:**
> The French Revolution began in 1789 when financial crisis and food
> shortages led to widespread unrest.

### 21. Knowledge-cutoff disclaimers and speculative gap-filling

**Words to watch:** as of [date], Up to my last training update, While
specific details are limited/scarce..., based on available information, not
publicly available, maintains a low profile, keeps personal details private,
prefers to stay out of the spotlight, likely [grew up/studied/began], it is
believed that.

**Why:** Two related tells. (a) Older models leave knowledge-cutoff
disclaimers in text. (b) When a model can't find a source, it writes a
paragraph about not finding one, then invents plausible filler. For Effective
copy: say what isn't known, or cut the sentence. Do not dress a guess up as
fact.

**Before (cutoff disclaimer):**
> While specific details about the company's founding are not extensively
> documented in readily available sources, it appears to have been established
> sometime in the 1990s.

**After:**
> The company's founding date is not documented in the available sources.
> (Or cut the sentence. State a date only if a source provides one.)

**Before (speculative gap-fill):**
> Information about her early life is not publicly available, suggesting she
> maintains a low profile and keeps personal details private. She likely grew
> up in a middle-class household, which shaped her later interest in education
> reform.

**After:**
> Her early life is not documented in the available sources. (Or omit the
> section.)

### 22. Sycophantic / servile tone

**Why:** Overly positive, people-pleasing language.

**Before:**
> Great question! You're absolutely right that this is a complex topic.
> That's an excellent point about the economic factors.

**After:**
> The economic factors you mentioned are relevant here.

---

## Filler and hedging

### 23. Filler phrases

| Before | After |
|---|---|
| "In order to achieve this goal" | "To achieve this" |
| "Due to the fact that it was raining" | "Because it was raining" |
| "At this point in time" | "Now" |
| "In the event that you need help" | "If you need help" |
| "The system has the ability to process" | "The system can process" |
| "It is important to note that the data shows" | "The data shows" |

### 24. Excessive hedging

**Why:** Over-qualifying statements.

**Before:**
> It could potentially possibly be argued that the policy might have some
> effect on outcomes.

**After:**
> The policy may affect outcomes.

### 25. Generic positive conclusions

**Why:** Vague upbeat endings.

**Before:**
> The future looks bright for the company. Exciting times lie ahead as they
> continue their journey toward excellence. This represents a major step in
> the right direction.

**After:**
> (Cut the paragraph. End on the last concrete fact instead of a send-off.
> If the source states real plans, use those.)

### 26. Hyphenated word pair overuse

**Words to watch:** third-party, cross-functional, client-facing, data-driven,
decision-making, well-known, high-quality, real-time, long-term, end-to-end.

**Why:** AI hyphenates these uniformly, including in predicate position ("the
report is high-quality"). Humans hyphenate inconsistently: typically only
when the compound is attributive ("a high-quality report") and often dropping
the hyphen otherwise ("the report is high quality"). Keep attributive-position
hyphens; drop them when the compound follows the noun.

**Before:**
> The cross-functional team delivered a high-quality, data-driven report. The
> team is cross-functional, the report is high-quality, and the methodology is
> data-driven.

**After:**
> The cross-functional team delivered a high-quality, data-driven report. The
> team is cross functional, the report is high quality, and the methodology
> is data driven.

### 27. Persuasive authority tropes

**Phrases to watch:** The real question is, at its core, in reality, what
really matters, fundamentally, the deeper issue, the heart of the matter.

**Why:** LLMs use these phrases to pretend they are cutting through noise to
some deeper truth, when the sentence that follows usually just restates an
ordinary point with extra ceremony.

**Before:**
> The real question is whether teams can adapt. At its core, what really
> matters is organizational readiness.

**After:**
> The question is whether teams can adapt. That mostly depends on whether the
> organization is ready to change its habits.

### 28. Signposting and announcements

**Phrases to watch:** Let's dive in, let's explore, let's break this down,
here's what you need to know, now let's look at, without further ado.

**Why:** LLMs announce what they are about to do instead of doing it.

**Before:**
> Let's dive into how caching works in Next.js. Here's what you need to know.

**After:**
> Next.js caches data at multiple layers, including request memoization, the
> data cache, and the router cache.

### 29. Fragmented headers

**Signs to watch:** A heading followed by a one-line paragraph that simply
restates the heading before the real content begins.

**Why:** LLMs often add a generic sentence after a heading as a rhetorical
warm-up. It adds nothing and makes the prose feel padded.

**Before:**
> ## Performance
>
> Speed matters.
>
> When users hit a slow page, they leave.

**After:**
> ## Performance
>
> When users hit a slow page, they leave.

### 30. Diff-anchored writing

**Why:** Documentation or comments written as if narrating a change rather
than describing the thing as it is. Unless the document is inherently
version-scoped (changelogs, release notes, migration guides), it should read
coherently without knowing what changed in the last commit.

**Before:**
> This function was added to replace the previous approach of iterating
> through all items, which caused O(n²) performance.

**After:**
> This function uses a hash map for O(1) lookups, avoiding the O(n²) cost of
> naive iteration.

### 31. Manufactured punchlines and staccato drama

**Why:** LLMs often make every sentence land like a quotable closer, then
stack short declarative fragments to manufacture drama. A single short
sentence for emphasis is fine; a run of them starts to sound engineered.

**Before:**
> Then AlphaEvolve arrived. It had no preference for symmetry. No aesthetic
> prior. No nostalgia for human taste. The old rules were gone.

**After:**
> AlphaEvolve changed the search because it did not favor symmetry or
> human-looking designs. That made some of the older assumptions less useful.

### 32. Aphorism formulas

**Words to watch:** X is the Y of Z, X becomes a trap, X is not a tool but a
mirror, the language of, the currency of, the architecture of.

**Why:** LLMs turn ordinary claims into reusable aphorisms that sound
profound without adding precision. Replace the formula with the concrete
claim it gestures at.

**Before:**
> Symmetry is the language of trust. Efficiency becomes a trap when teams
> forget the human layer.

**After:**
> Symmetric layouts often feel more predictable to users. Teams can
> over-optimize workflows and miss how people actually use them.

### 33. Conversational rhetorical openers

**Phrases to watch:** Honestly?, Look, Here's the thing, The thing is, Let's
be honest, Real talk, when used as standalone hooks or fake-candid pauses
before an ordinary point.

**Why:** LLMs open with a fake-candid hook to manufacture intimacy before
delivering a routine claim. The tell is the theatrical pause-and-reveal: a
one-word question or aside, then the "real" answer. A person being honest
usually just says the thing.

**Before:**
> Is it worth the price? Honestly? It depends on how often you'll use it.

**After:**
> Whether it's worth the price depends on how often you'll use it.

---

### 34. Faux-insight setups

**Phrases to watch:** what nobody tells you, here's the secret, the surprising
truth, most people miss this, the part no one talks about.

**Why:** The setup claims novelty before earning it. State the specific point
directly unless the source contains a genuinely surprising, supported finding.

**Before:**
> What nobody tells you is that implementation is the hardest part.

**After:**
> Implementation is usually the hardest part.

### 35. Colon reveals

**Why:** LLMs use a short setup followed by a colon to manufacture a reveal,
especially in sales copy. Colons are not inherently a problem; flag the
construction when the material after the colon does not justify the drama.

**Before:**
> The best part: it learns from every workflow.

**After:**
> It retains approved workflow knowledge for later use.

### 36. Clipped negative lists

**Why:** Repeated "Not X. Not Y. Z." fragments create artificial momentum and
often replace an ordinary contrast.

**Before:**
> Not a chatbot. Not another dashboard. A new operating model.

**After:**
> Effective AI is an operating platform rather than a standalone chatbot or
> dashboard.

### 37. Rhetorical self-Q&A

**Why:** Asking and immediately answering a predictable question can sound
like a scripted presentation. Keep it only when the question reflects how the
audience genuinely frames the issue.

**Before:**
> The result? Faster decisions and better outcomes.

**After:**
> The review took less time and produced a documented decision.

### 38. Fake-profound kickers and recap endings

**Why:** LLMs often end by restating the thesis as a maxim or summarizing
points the reader just read. End on the last concrete fact, decision, or next
step instead.

**Before:**
> Because in the end, transformation is not about technology. It is about
> people. The takeaway is clear: the future belongs to those who adapt.

**After:**
> The team will test the workflow with two product managers next week.

### 39. Formatting that substitutes for prose

**Signs to watch:** Bullets that form one continuous thought, headings over
one or two sentences, and repeated bold labels that force simple prose into a
template.

**Why:** Structure should help scanning. It should not make a short passage
look comprehensive. Combine related bullets or remove micro-headings when
ordinary paragraphs read more naturally.

### 40. Repeated list-sentence cadence

**Why:** LLM drafts often create momentum by stacking short sentences with the
same grammar: "A [noun] [verb]. A [noun] [verb]. A [noun] [verb]." The same
thing happens with "Some..." lists. Each sentence can be true, but the pattern
becomes conspicuous when several posts use it. Use a normal paragraph, vary the
sentence architecture, or pick the most concrete example and explain why it
matters.

**Before:**
> In insurance, monitoring is only the first part of the job. A state bulletin
> changes. A competitor filing shows up. A form update creates a question. The
> work starts when the right person sees the signal.

**After:**
> In insurance, monitoring is only the first part of the job. The work starts
> when a relevant bulletin, filing, or form update reaches the person who can
> decide whether it changes a product, rate review, compliance step, or customer
> commitment.

---

### 41. Rhetorical question stacks

**Why:** One good rhetorical question can focus a reader. A full paragraph of
questions often feels like presentation scaffolding. It asks the reader to do
the writer's organizing work and creates a recognizable AI cadence. Convert
most of the questions into declarative prose about the actual choices,
constraints, or tradeoffs.

**Before:**
> Should this arrive every morning, only when something changes, or before a
> standing meeting? Does the actuarial team want the same view as product or
> compliance? When does a summary become a task? Who needs to see the source
> link before trusting it?

**After:**
> The delivery rhythm matters. A daily update, an exception-only alert, and a
> pre-meeting brief create different behavior. Actuarial, product, and
> compliance teams may need different views, and a summary may need to become a
> task only after the source material has been reviewed.

---

### 42. Over-neat bookend closers

**Why:** LLM drafts often end by wrapping the post in a final "That is..." or
"This is..." sentence that sounds clean but too manufactured. The problem is
not the insight; it is the packaging. Put the actual concept in the subject
position and let the sentence do less announcing.

**Before:**
> That is what compounding should mean in regulated work: governed context that
> gets better around the way the company actually operates.

**After:**
> Compounding in regulated work should mean: governed context that gets better
> around the way the company actually operates.

---

### 43. Robotic symmetry

**Why:** Repeated sentences with identical length and grammar can make prose
sound generated even when each sentence is acceptable alone. Break the pattern
by combining related thoughts, changing emphasis, or letting one sentence
carry more weight.

**Before:**
> Teams need better data. Teams need better tools. Teams need better
> workflows.

**After:**
> Teams need reliable data and tools that fit the way they already work.

---

## Detection guidance

### What NOT to flag (false positives)

A clean human writer can hit several patterns without any AI involvement.
Before rewriting, sanity-check that you are not gutting legitimate prose.
The following are not reliable indicators on their own:

- **Perfect grammar and consistent style.** Many writers are professionals or
  have been edited. Polish does not equal AI.
- **Mixed casual and formal registers.** Common in technical fields.
- **"Bland" or dry prose.** AI prose has specific tells. Dryness without those
  tells is just dry writing.
- **Formal or academic vocabulary.** AI overuses specific fancy words (see
  pattern 7), not all fancy words. Do not flatten "ostensibly" or
  "constituent" just because they sound brainy.
- **One curly quote or one short sentence.** Tells only in clusters. Effective
  company copy separately follows a no-em-dash house rule.
- **Common transition words in isolation.** "Additionally", "moreover",
  "consequently" are AI-coded only when piled up. One "however" is not a tell.
- **Unsourced claims.** Most of the web is unsourced.
- **Correct, complex formatting.** Visual editors and templates produce clean
  output.
- **Secondhand text.** Do not rewrite watched phrases inside quotations,
  titles, proper names, or examples where the phrase is being discussed.

### Signs of human writing (preserve these)

When you see these, lean toward leaving the prose alone:

- **Specific, unusual, hard-to-fabricate detail.** A real address. A weird
  quote. LLMs round off specifics; humans hoard them.
- **Mixed feelings and unresolved tension.** LLMs default to clean takes.
- **Dated, era-bound references.** Slang, memes, or in-jokes that map to a
  specific year.
- **First-person editorial choices the writer can defend.**
- **Variety in sentence length.** Real writing alternates short and long.
- **Genuine asides, parentheticals, or self-corrections.**

When in doubt, look for **clusters** of tells, not isolated ones. Do not claim
AI authorship from these patterns. They are editing signals, not provenance
evidence.
