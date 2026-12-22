# Effective AI App Library

Open-source example apps built with Effective AI. Explore how they work, run them with sample data, and adapt them for your own workflows.

## Apps

- [Competitive Rate Watch](apps/competitive-rate-watch/) watches one insurer's competitors' rate filings in every state, compares their rate moves with the insurer's own, and emails the team what changed.
- [Competitor Filing Newsletter](apps/competitor-filing-newsletter/) is a weekly newsletter of an insurer's competitors' filings in its specialty lines, drafted by an agent from SERFF with the evidence behind every story, and a reader where the team reads each issue and asks about it.
- [Document Compare](apps/document-compare/) compares two PDFs, such as two editions of a policy form, and shows every change as highlighted pages, a redline, a line-by-line diff and a filterable table, with an agent that explains what the changes mean for coverage.
- [Underwriting Desk](apps/underwriting-desk/) lets underwriters work broker submissions on a program run in Effective: the answers its rules need, referrals and sign-offs, quotes, binds and declines.

## Use an app

1. Choose an app from the list above and read its README.
2. Check its prerequisites, supported platform version, and required integrations.
3. Follow its setup instructions using the supplied sample data.
4. Run its verification steps before adapting it to your own data.

Apps may require an Effective AI account and external services. Each app documents its requirements and any services that may incur costs.

## Contribute an app

We welcome examples from the Effective AI team and community.

Follow the [contribution guide](CONTRIBUTING.md). Keep each app in its own directory at the repository root. Smaller applets belong under `applets/<applet-name>/`.

## Repository layout

As apps are added, organize them as follows. App and applet directories are created when their code is ready.

```text
README.md
CONTRIBUTING.md
LICENSE
<app-name>/
  README.md
  code/
  images/
  setup-guides/
applets/
  <applet-name>/
    README.md
    code/
    images/
    docs/
```

Each app's README explains what it does, who it is for, its dependencies, and how to set it up. Put source or importable files in `code/` and screenshots or GIFs in `images/`. Use `setup-guides/` or `docs/` for longer setup instructions; small apps can keep setup in their README. Create only the directories an example needs.

## License

Original content in this repository is available under the [MIT License](LICENSE). Third-party dependencies and assets retain their own licenses.
