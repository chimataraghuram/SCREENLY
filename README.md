<div align="center">

<img src="public/icons/icon128.png" alt="Screenly Logo" width="112" />

# Screenly

### Capture. Edit. Convert. Keep it local.

Screenly is a privacy-first Manifest V3 browser extension for capturing visible pages, full pages and selected areas, then editing and exporting them locally.

Free · Ad-free · Tracker-free · No account required

<p>
  <a href="https://github.com/chimataraghuram/SCREENLY/releases"><img src="https://img.shields.io/badge/Chrome_Web_Store-Coming_Soon-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Screenly Chrome Web Store release" /></a>
  <a href="PRIVACY.md"><img src="https://img.shields.io/badge/Privacy-Policy-059669?style=for-the-badge&logo=letsencrypt&logoColor=white" alt="Screenly Privacy Policy" /></a>
  <a href="https://github.com/chimataraghuram/SCREENLY/actions/workflows/ci.yml"><img src="https://github.com/chimataraghuram/SCREENLY/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
</p>

![Manifest V3](https://img.shields.io/badge/Manifest-V3-38bdf8?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646cff?style=flat-square&logo=vite&logoColor=white)

</div>

> **Release status:** Screenly is the second extension in the TechBoy release line after [Aqua](https://github.com/chimataraghuram/Aqua). The product is being prepared for its first Chrome Web Store submission. The current name and logo are provisional and can be replaced later.

## What is Screenly?

Screenly gives you a fast capture wheel and a local editing workspace. Capture a page, crop or annotate it, blur sensitive regions, choose an export format, and save the result. You can also right-click any web image to convert it or copy it to the clipboard.

## Features

| Area | Included |
| --- | --- |
| **Capture** | Visible page, full page stitching and selected-area capture with keyboard shortcuts |
| **Editing** | Crop, pen, highlighter, text, arrows, shapes, blur, pixelate, redaction, resize and adjustments |
| **Export** | PNG, JPG, WebP and PDF, with quality controls and optional quick download |
| **Web images** | Right-click image conversion or copy to clipboard |
| **Utilities** | Local color picker, universal image conversion, file drops and URL-based image conversion |
| **Preferences** | Theme, motion, filename, download folder, history retention and keyboard shortcuts |
| **Privacy** | No account, telemetry, ads, analytics or Screenly server |

## Privacy & security

Screenly processes captures and conversions in the browser. Optional history and preferences stay in Chrome extension storage. An image URL is requested only when you explicitly choose a URL-based or right-click conversion; the request goes directly from your browser to that website. Screenly does not upload captures to the maintainer.

Read the full [Privacy Policy](PRIVACY.md), [permission reference](docs/permissions-reference.md), and [Chrome release audit](docs/chrome-release-audit.md).

## Installation

### Build from source

```bash
git clone https://github.com/chimataraghuram/SCREENLY.git
cd SCREENLY
npm ci
npm test
npm run build
```

### Load in Chrome, Edge or another Chromium browser

1. Open `chrome://extensions` (or the equivalent extensions page).
2. Enable **Developer mode**.
3. Select **Load unpacked** and choose the generated `dist/` folder.

See the complete [installation guide](docs/installation.md).

## Store publishing materials

The repository includes the store-ready [listing copy and data-use draft](docs/chrome-store-listing.md), [permission explanations](docs/permissions-reference.md), [reviewer walkthrough](docs/chrome-release-audit.md), and legal/support documents. The final ZIP is intentionally not committed. The exact built `dist/` folder must be reviewed and zipped by the publisher immediately before upload.

## Project structure

```text
SCREENLY/
├── docs/              # Installation, privacy, support and store release docs
├── public/            # Manifest and extension icons
├── src/background/    # Service worker, capture orchestration and context menu
├── src/content/       # Radial wheel, selected-area and full-page capture
├── src/convert/       # Local universal converter
├── src/offscreen/     # Canvas, blob, clipboard and PDF processing
├── src/preview/       # Crop, annotate, redact and export workspace
├── src/settings/      # Preferences and local history controls
├── src/tools/         # Local tool hub
├── tests/             # Vitest unit tests
└── .github/           # CI and issue templates
```

## Documentation & support

- [Privacy Policy](PRIVACY.md)
- [Chrome Web Store listing](docs/chrome-store-listing.md)
- [Release audit](docs/chrome-release-audit.md)
- [Installation](docs/installation.md)
- [Support](docs/support.md)
- [Open an issue](https://github.com/chimataraghuram/SCREENLY/issues)

## License

Screenly is available under the [MIT License](LICENSE).

## Developer

<div align="center">

<img src="https://github.com/chimataraghuram.png" alt="Chimata Raghuram" width="96" />

### CHIMATA RAGHURAM (TECHBOY)

*Indian Student Developer · Full-Stack Developer & AI Enthusiast*

[GitHub](https://github.com/chimataraghuram) · [LinkedIn](https://www.linkedin.com/in/chimataraghuram/) · [Email](mailto:chimataraghuram@gmail.com)

**COOKED BY RAGHU ❤️**

</div>
