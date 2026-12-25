# Contributing to Screenly

Issues and pull requests are welcome. For feature work, please open an issue first so the scope and browser permissions can be reviewed.

## Local development

```bash
npm install
npm test
npm run build
```

Load the generated `dist/` folder from `chrome://extensions` with Developer mode enabled. Keep all processing local and avoid adding analytics, remote executable code, or permissions that are not necessary for the feature.

## Pull requests

Explain the user-facing change, privacy impact and permissions impact. Include tests for behavior that can be tested without a browser. Never commit credentials, personal captures or store ZIPs.
