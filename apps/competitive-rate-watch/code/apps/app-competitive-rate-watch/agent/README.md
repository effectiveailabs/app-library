# Refresh agent

Runs from two Effective subscriptions in the customer's workspace: daily (instant
alerts) and on the 1st of each month (monthly summary). It starts the app's
refresh job, reads any new 0% rate filings through the app's own SERFF tools,
saves quote-checked findings, and publishes the refresh. While the `review`
setting is on (the default), publishing waits for a dataset admin to approve it
in the app. The agent is read-only: it has no sandbox and acts only through the
tools in `mcp/tools.json`.
