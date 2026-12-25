# Installation

## From source

```bash
git clone https://github.com/chimataraghuram/SCREENLY.git
cd SCREENLY
npm ci
npm test
npm run build
```

In Chrome, open `chrome://extensions`, enable Developer mode, select **Load unpacked**, and choose the generated `dist/` directory.

## Permissions and privacy

Read [PRIVACY.md](../PRIVACY.md) and [the permission reference](permissions-reference.md) before installing. Screenly performs capture and conversion locally and stores optional history in browser extension storage.
