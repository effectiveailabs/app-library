# Filings and Rate Watch

Track new insurance filings, requested rate changes, and approvals. This example is for insurance product, actuarial, and competitive intelligence teams that want separate watches for different states, carriers, or lines of business.

![Filings and Rate Watch showing the synthetic All Matches feed and three saved watches](images/watch-feed.png)

## Run the sample

The local example requires Node.js 22.13 or later and pnpm 9. It uses SQLite in memory and runs on the loopback address. It needs no Effective account, API key, SERFF access, or email account.

From the root of the App Library repository, run these commands:

```sh
cd filings-watch/code/apps/app-filings-watch/ui
pnpm install --frozen-lockfile
pnpm demo
```

Open the local URL printed by Vite. The demo loads four fictional filings and three saved watches through the same Worker routes used by the hosted app. Select **All Matches** to see three matching updates, then **All Activity** to see the fourth. Open **Requested Rate Increases 5%+** to see the sample personal auto filing with a 7.5% requested change. Use **Recent filings** to filter the synthetic catalog by state or company.

To change the sample, edit [sample-data.mjs](code/apps/app-filings-watch/ui/scripts/sample-data.mjs) and restart. Stop the server with Ctrl+C to discard all sample rows and any changes you made. The local demo sends no mail and makes no live filing requests.

## Deploy to Effective

The source targets Effective Apps v2 with a TypeScript Worker and the `effective-app-release/v1` release format. To use real data, you need an Effective workspace with App Build and App Publish access, a user with App Run and SERFF catalog access, and the ability to create a named branch in the app source repository.

1. In Effective, create a full Apps v2 app with ID `app-filings-watch`. Clone the source repository that Effective creates for that app.
2. In the target checkout, switch to a named development branch. Copy the contents of [code/apps/app-filings-watch](code/apps/app-filings-watch/) into `apps/app-filings-watch/` in the target checkout. Commit and push that branch to the app's source repository.
3. From the target checkout root, build the release.

   ```sh
   node apps/app-filings-watch/build-release.mjs --out ../filings-watch-release.json
   ```

4. With an Effective user credential that has App Publish, use the Apps API on your workspace.

   - Send `appId`, `sourceSha`, `bundleSha256`, and `bundleSizeBytes` from the builder to `POST /api/v2/apps/release-uploads`. If the response includes an upload target, PUT the bundle to its signed URL with the returned headers. Send the Effective credential only to your workspace API.
   - Send `appId`, `sourceSha`, `bundleSha256`, and `target: { "environment": "preview", "branch": "<your-branch>" }` to `POST /api/v2/apps/deployments` with a fresh `Idempotency-Key`. Poll the `Location` it returns, then open the resulting preview URL as a user with App Run.
5. Use **Recent filings** to verify catalog access. To populate saved watches, connect an authorized SERFF event reader to the [event forwarder](code/apps/app-filings-watch/README.md#connect-the-serff-stream). To turn on the optional email alerts, configure approved account addresses in your private source repository and follow the [email setup](code/apps/app-filings-watch/README.md#enable-email-alerts-in-your-deployment).

A deployment creates or migrates the app's D1 database. Your own connected forwarder writes incoming events there. Live SERFF catalog calls are billed for returned results under your Effective plan. Effective email delivery is subject to workspace policy and quotas. The demo does not add live connectors or recipient addresses.

### Troubleshooting

- **The local address differs from the example.** Use the URL printed by Vite. It picks a free port if the default is busy.
- **An Effective watch has no activity.** Check the event forwarder and the watch filters. Recent filings browses the catalog independently of the watch feed.
- **Email is unavailable.** Check the app release's capabilities and approved recipients, and use the same Effective account for the watch and the event invocation key.

## Verification and licenses

Verified on December 2, 2026 with Node.js 24 and pnpm 9. From the UI directory, run `pnpm test` and `pnpm build`. The local demo exercises the shipped Worker, both SQLite migrations, the synthetic catalog, and the event matcher. The sanitized App Library snapshot was tested locally. A live SERFF subscriber and an email delivery test require a configured Effective deployment.

The example source is MIT licensed. React, TanStack Query and Router, and StyleX are installed as separately licensed dependencies. The Geist font is installed through Fontsource under the SIL Open Font License 1.1. The Effective Apps SDK and design system are installed from their published npm packages and retain their own terms. This repository does not vendor dependency source or fonts.
