# Contributing to Effective AI App Library

Contribute a useful, reproducible example that someone else can run and understand.

## Add an app

1. Fork this repository and create a branch for your contribution.
2. Create `<app-name>/` at the repository root using a short, descriptive, lowercase name with hyphens. For a smaller applet, use `applets/<applet-name>/`.
3. Write a README in that directory covering the requirements below.
4. Put source or supported app exports in `code/`, screenshots in `images/`, and include synthetic sample data. Put longer setup instructions in `setup-guides/` or `docs/`; small apps can keep setup in their README. Create only the directories the example needs.
5. Follow your own setup guide in a clean environment and record what you verified.
6. Add a relative link and a one-sentence description to the app list in the root README.
7. Open a pull request explaining what the app does, its prerequisites, and the verification you performed.

## What each app needs

- A clear use case and intended audience.
- Source or supported export files, with the exact installation or import steps.
- The tested Effective AI version or release, required account access, integrations, and dependencies.
- Synthetic sample data and instructions to load and remove it.
- Screenshots that show the app with sample data.
- Configuration instructions, including an example environment file if needed.
- A short walkthrough, expected results, and troubleshooting for likely setup failures.
- A verification date, commands or manual checks, and known limitations.
- Attribution and compatible licenses for third-party code, dependencies, and assets.

Include runnable code or importable artifacts before adding an app to the published list. A proposal or screenshot alone is not a published app.

## Data and credentials

Use synthetic data. Keep credentials, access tokens, private app exports, tenant identifiers, customer data, and internal URLs out of commits and screenshots. Example configuration must use obvious placeholders. Explain any setup step that writes data or invokes a paid external service.

## Keep examples easy to maintain

Keep each app self-contained. Include only generated files needed to run or import it. Document its own build and verification commands; this repository does not impose a shared application framework.

When changing an existing app, update its setup guide and repeat the checks affected by the change. Describe the results and any checks you could not run in your pull request.

## License

Submit only material you have the right to share under this repository's MIT license. Preserve required third-party notices and identify assets or dependencies with separate licenses.
