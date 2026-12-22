# Document Compare agent

Explains comparisons made in the app and saves its analysis back to them:

- **Questions.** Summarizes what changed, with quotes and page numbers.
- **Coverage analysis.** Annotates each change and classifies the comparison as a
  whole. The Context, Summary and Coverage Impact tabs show it.
- **Filing context.** Reads SERFF through the app's `serff:view` capability and
  fills the Filing Context tab.

It works through the tools in `mcp/tools.json`. It cannot upload documents, start
a comparison or delete one.
