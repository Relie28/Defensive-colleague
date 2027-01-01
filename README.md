# Colleague Newsletter Maker

[Open the live website](https://relie28.github.io/Defensive-colleague/)

A browser-based tool for creating and downloading a colleague recognition newsletter.

## Use

Open the website, edit the issue details and story, add an optional photo, and select **Download PDF**. Saved issues are kept in the browser you use.

## Run locally

The app loads JavaScript modules, stylesheets, fonts, and JSON data, so run it
through a local web server rather than opening `index.html` directly:

```sh
python3 tools/serve.py
```

Then open [http://localhost:8000](http://localhost:8000). The server rebuilds
the site at startup and serves the files from `dist/`.

To build the deployable site without starting a server, run:

```sh
python3 tools/build.py
```

## Project structure

```text
assets/
  fonts/                 Inter font files used by the preview and PDF
src/
  components/            Form, photo editor, preview, dialogs, and messages
  data/                  Newsletter defaults, scenarios, and form sections (JSON)
  features/              Shared newsletter layout and PDF export
  services/              Browser storage, draft migration, and font loading
  styles/                Base and component stylesheets
  utils/                 Shared DOM and newsletter-state helpers
  app.js                 Connects the app components and services
  main.js                Loads JSON and starts the app
tools/
  build.py               Copies the full static site into dist/
  serve.py               Builds and serves the site locally
vendor/
  jspdf.umd.min.js       Third-party PDF library
index.html               Accessible page structure and component mount points
```

To change newsletter copy, update `src/data/defaults.json` or
`src/data/scenarios.json`. Edit field labels and sections in
`src/data/form-sections.json`; styles and component behavior are kept separate.
