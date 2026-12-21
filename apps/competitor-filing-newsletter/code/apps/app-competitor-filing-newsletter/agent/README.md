# Desk agent

One agent serves the desk, as the legacy app's two preset agents did:

- **Readers' questions** (the legacy concierge). Answers questions about an
  edition and the evidence behind it, and digs into filings with the SERFF
  tools. Read-only.
- **Draft production** (the legacy producer loop). Runs when a person or a
  schedule asks for the next edition. It follows the desk's weekly loop SOP,
  discovers and qualifies filings in SERFF, writes one Markdown edition and
  saves it as a draft with its run record. It never publishes or sends.

When a person in a chat asks for an issue by number, the agent marks it published
or returns it to draft.

Both read the desk's operating package (`desk/`, rendered with manifest.json)
through `read_desk_doc`, in place of the legacy app's Context Base package.
The agent runs in `standard` mode because draft production gathers nonfiling
evidence (court opinions, launches) as platform artifacts, as the legacy
producer did.
