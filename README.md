# Effective AI App Library

Open-source example apps built with Effective AI. Explore how they work, run them with sample data, and adapt them for your own workflows.

## Apps

The library is getting started. No sample apps have been published yet.

Each published app will be listed here with a description and a link to its directory, containing source, screenshots, setup instructions, and sample data.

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
