<div align="center">

<img src="public/icons/icon128.png" alt="Screenly Logo" width="112" />

# Screenly

### ⚡ Capture More. Edit Faster. Keep It Local. ⚡

Screenly is a free, privacy-first browser extension for capturing, editing, converting and downloading screenshots and web images directly in your browser.

Free · Ad-free · Tracker-free · No account required

<p>
  <a href="https://github.com/chimataraghuram/SCREENLY/releases"><img src="https://img.shields.io/badge/Chrome_Web_Store-Coming_Soon-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Screenly Chrome Web Store release" /></a>
  <a href="PRIVACY.md"><img src="https://img.shields.io/badge/Privacy-Policy-059669?style=for-the-badge&logo=letsencrypt&logoColor=white" alt="Screenly Privacy Policy" /></a>
  <a href="https://github.com/chimataraghuram/SCREENLY/actions/workflows/ci.yml"><img src="https://github.com/chimataraghuram/SCREENLY/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
</p>

![Manifest V3](https://img.shields.io/badge/Manifest-V3-38bdf8?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646cff?style=flat-square&logo=vite&logoColor=white)
![Tests](https://img.shields.io/badge/Tests-17_passing-16a34a?style=flat-square)

</div>

> **Release status:** Screenly is the second extension in the TechBoy release line after [Aqua](https://github.com/chimataraghuram/Aqua). It is being prepared for its first Chrome Web Store submission. The current product name and logo are provisional and can be replaced later.

## What is Screenly?

Screenly is a browser extension that turns screenshots and web images into editable, export-ready assets. It can capture a visible page, stitch a full page, or let you draw a selected area. The result opens in a local workspace where you can crop, annotate, blur, pixelate, redact, resize and export.

Screenly also adds a right-click menu for saving or converting web images to PNG, JPG, WebP or PDF. A local universal converter, color picker, clipboard tools, preferences and optional capture history complete the workflow.

## Why Screenly?

> ⭐ **Built for fast visual work without accounts, uploads or distraction.** <br />
> ⭐ **Completely free, ad-free and tracker-free — your captures stay under your control.**

Screenshots are part of everyday work: saving a bug, explaining a design, documenting a flow, sharing a small lesson or keeping a visual reference. Existing tools can be slow, cluttered, cloud-dependent or limited to a single capture mode. Screenly brings capture, editing and conversion together in one browser workflow.

The extension was designed around a simple principle: the browser should be able to do the work locally. Capture pixels in the active tab, process them in the browser, and let the user choose when to download or copy the result. There is no Screenly account to create, no developer dashboard receiving captures and no advertising layer between the user and the image.

Screenly is the second TechBoy extension after Aqua. Aqua helps coding solutions flow into GitHub; Screenly helps visual work flow from the browser into a clean, editable artifact.

**Screenly — Capture more. Edit faster. Keep it local.**

## Screenly in Action

This walkthrough is prepared for the final launch README. The screenshot slots below are intentionally reserved for the finalized designs and product captures. Add the approved files under `assets/screenshots/` using the filenames shown; no README structure needs to change.

### Getting Started

1. Pin Screenly and click its toolbar icon on a normal web page.
2. Choose Visible Page, Full Page or Selected Area from the radial wheel.
3. Open the result in Preview, edit it locally, then choose an export format.

<!-- Screenshot slot: assets/screenshots/01-welcome-wheel.png -->

### Capture Modes

Screenly supports a visible viewport capture, a stitched full-page capture and a rectangle selected directly on the page. Press `Esc` to cancel an interactive capture. Keyboard shortcuts are available for the common capture actions.

<!-- Screenshot slot: assets/screenshots/02-capture-modes.png -->

### Edit & Annotate

Preview includes crop, pen, highlighter, text, arrows, shapes, blur, pixelate, permanent redaction, resize and image adjustments. Edits remain in the local browser workspace until you export or copy the result.

<!-- Screenshot slot: assets/screenshots/03-preview-editor.png -->

### Convert & Export

Export a capture as PNG, JPG, WebP or PDF. The universal converter accepts local files and user-provided image URLs. The right-click image menu provides the same quick formats and a deliberate copy-to-clipboard action.

<!-- Screenshot slot: assets/screenshots/04-converter.png -->

### Settings & History

Settings control quality, filenames, download behavior, theme, motion, annotation defaults and optional local history. History can be disabled or cleared at any time.

<!-- Screenshot slot: assets/screenshots/05-settings-privacy.png -->

## Features

| Area | Available in the current source |
| --- | --- |
| **Capture** | Visible page, full-page stitching and selected-area capture with timer support |
| **Editing** | Crop, pen, highlighter, text, arrows, shapes, blur, pixelate, redaction, resize and adjustments |
| **Export** | PNG, JPG, WebP and PDF with quality, filename and download controls |
| **Web images** | Right-click save/convert menu and explicit copy-to-clipboard action |
| **Conversion** | Local image, PDF, spreadsheet and document conversion workflows |
| **Utilities** | Radial tool wheel, color picker, image tools and local history |
| **Preferences** | Theme, reduced motion, wheel size, default format, download folder and retention settings |
| **Privacy** | No account, developer backend, telemetry, advertising SDK or analytics tracker |

These are source capabilities. A successful build does not by itself establish live compatibility or store acceptance on every browser.

## Supported Platforms

Screenly is designed for desktop Chromium browsers with Manifest V3 support. The primary release target is Google Chrome. The extension's capture APIs may be limited on browser-internal pages, extension pages, store pages and other restricted URLs.

| Platform | Status | Notes |
| :---: | :---: | :--- |
| **Google Chrome** | Primary target | Manifest V3; load the generated `dist/` folder or use the future Chrome Web Store listing |
| **Microsoft Edge** | Chromium-compatible target | Manual unpacked installation; store certification is separate |
| **Brave** | Chromium-compatible target | Manual unpacked installation; browser privacy settings may affect page behavior |
| **Opera / Vivaldi** | Chromium-compatible targets | Manual unpacked installation; live coverage is separate from Chrome review |
| **Arc and Chromium** | Build-compatible targets | Manual unpacked installation; not a separate store release yet |
| **Firefox / Safari** | Not release targets yet | No Firefox or Safari-specific packaging is claimed by this release |

Screenly is intended for desktop browsers. Mobile browsers without desktop extension support are not supported.

## Quick Shot

**Pin → Click → Capture → Edit → Export.**

For a fast screenshot, use `Alt+Shift+V` for the visible page, `Alt+Shift+F` for the full page, or `Alt+Shift+A` for a selected area. Open Preview when you want to annotate, blur or redact before saving.

## Quick Start

1. **Install Screenly** from the Chrome Web Store when the first public release is available, or follow the [manual installation guide](docs/installation.md).
2. **Pin Screenly** to the browser toolbar.
3. **Open a normal web page** and click the Screenly icon.
4. **Choose a capture mode** from the radial wheel, or use a keyboard shortcut.
5. **Edit and export** the result from Preview.
6. **Open Settings** to tune formats, quality, downloads, motion and local history.

## Privacy & Security

> ⭐ **Your captures stay in your browser unless you explicitly download or copy them.** <br />
> ⭐ **Built by an Indian student developer — a student never wants your data.**

- Screenly processes captures, stitching, editing, format conversion and PDF generation locally in the browser.
- There is no Screenly backend, account system, analytics, advertising tracker or telemetry endpoint.
- A remote image is requested only when you explicitly choose a right-click or URL-based conversion; the request goes directly from your browser to that website.
- Optional history and preferences remain in Chrome extension storage. You can disable or clear history in Settings.
- Screenly writes to the clipboard only after an explicit copy action and does not read the clipboard.
- Browser downloads remain under the browser's download controls. Uninstalling removes extension storage; downloaded files must be managed separately.

See the complete [Privacy Policy](PRIVACY.md), [Privacy & Data guide](docs/privacy-and-data.md), [permission reference](docs/permissions-reference.md), and [Security Policy](SECURITY.md).

<details>
<summary>Permissions and data handling</summary>

`activeTab` and `scripting` support user-requested page capture. `contextMenus` provides the image menu. `downloads` saves an export. `offscreen` provides local canvas, blob and clipboard processing. `storage` keeps preferences and optional history. `<all_urls>` supports capture and explicit image conversion across websites; Screenly does not build a browsing profile or continuously upload page contents.

</details>

## Browser Compatibility

Screenly targets desktop Chromium browsers that support Manifest V3. Chrome is the confirmed primary distribution channel; Edge, Brave, Opera, Vivaldi, Arc and Chromium are compatible manual-build targets. Browser-internal pages, extension pages and browser-store pages can restrict capture or script injection by design.

| Browser family | Availability | Verification note |
| :--- | :--- | :--- |
| Chrome 120+ | Primary target | Build and unpacked-install path verified in CI/build output |
| Edge / Brave | Compatible target | Chromium MV3 behavior; live browser certification remains separate |
| Opera / Vivaldi / Arc / Chromium | Compatible target | Manual build target; browser-specific behavior may vary |
| Firefox / Safari | Not claimed | Separate packaging and review are not part of this release |

## Documentation & Support

[TechBoy website](https://techboy.bbroot.com/) · [Screenly repository](https://github.com/chimataraghuram/SCREENLY) · [GitHub Issues](https://github.com/chimataraghuram/SCREENLY/issues)

Product email: [chimataraghuram@gmail.com](mailto:chimataraghuram@gmail.com). Keep private screenshots, credentials and personal data out of public reports.

- **Install and use:** [Installation](docs/installation.md), [Store listing](docs/chrome-store-listing.md).
- **Understand privacy:** [Privacy Policy](PRIVACY.md), [Privacy & Data](docs/privacy-and-data.md), [Permissions](docs/permissions-reference.md).
- **Prepare release:** [Chrome release audit](docs/chrome-release-audit.md), [Changelog](CHANGELOG.md).
- **Get help:** [Support guide](docs/support.md), [GitHub Issues](https://github.com/chimataraghuram/SCREENLY/issues).
- **Security:** report sensitive issues privately using [SECURITY.md](SECURITY.md).

## Architecture & Development

Screenly ships its executable logic locally and uses browser APIs for capture, processing, storage, downloads and explicit clipboard writes. It does not rely on a developer-operated data backend.

```mermaid
flowchart TD
    A["User starts a capture or image action"] --> B["Background worker and content UI"]
    B --> C["Browser capture APIs / selected image"]
    C --> D["Local offscreen canvas and conversion"]
    D --> E["Preview editor or requested download"]
    D --> F["Optional explicit clipboard write"]
    B --> G["Local settings and optional history"]
```

| Area | Technology |
| --- | --- |
| Language | TypeScript 5.7 |
| Browser extension | Manifest V3 |
| Build | Vite 6 |
| Image processing | Browser canvas, blobs and bundled libraries |
| PDF/export | Bundled local conversion libraries |
| Quality | TypeScript, Vitest and GitHub Actions |

### Local development

Prerequisites: Git and Node.js 20+.

```bash
git clone https://github.com/chimataraghuram/SCREENLY.git
cd SCREENLY
npm ci
npm test
npm run build
```

Load `dist/` at `chrome://extensions` with Developer mode enabled. Use **Load unpacked** and select the generated folder. See [installation](docs/installation.md) and the [release audit](docs/chrome-release-audit.md) for the complete workflow.

## Reliability & Testing

| Area | How Screenly handles it |
| :--- | :--- |
| **Capture rate limits** | Visible-tab capture retries known browser rate-limit failures with bounded delays. |
| **Full-page capture** | The page is captured in frames and stitched locally; `Esc` cancels the interactive flow. |
| **Restricted pages** | Browser and store pages are detected and the extension falls back without attempting unsafe injection. |
| **Large captures** | History storage is bounded by the configured retention and storage failures do not block an export. |
| **Export safety** | Conversion runs locally and the requested format is passed to the browser download API. |
| **User control** | Clipboard writes, downloads and history behavior are initiated or controlled by the user. |
| **Automated suite** | Vitest covers converter registration, image conversion and radial configuration behavior. |

The current release-preparation suite passes **17 tests across 3 files**. Type checking and the production Vite build pass. Store submission still requires manual smoke testing in the exact browser build and review of the final screenshots and dashboard declarations.

## Future Roadmap

Future work will be prioritised from verified issues and user feedback. Directions under consideration include finalized branding, Chrome Web Store publication, richer screenshot documentation, broader browser distribution, additional editing utilities, accessibility refinements, larger-capture performance improvements and optional workflow integrations.

These are evaluation areas, not dated release commitments.

> **Our commitment:** Screenly remains free, ad-free and tracker-free.

## Contributing

Great ideas grow through collaboration. Screenly welcomes students, beginners and experienced developers to contribute, share ideas and help improve the experience for everyone.

If Screenly makes your visual work easier, consider giving this repository a **⭐ Star** to support its growth.

- **Share your ideas:** Found a bug, have a suggestion or want a new feature? [Open a GitHub Issue](https://github.com/chimataraghuram/SCREENLY/issues).
- **Build with us:** Improve the code or documentation by submitting a [Pull Request](https://github.com/chimataraghuram/SCREENLY/pulls). Read the [Contribution Guidelines](CONTRIBUTING.md) and [Code of Conduct](CODE_OF_CONDUCT.md) first.

### Contributors

<a href="https://github.com/chimataraghuram/SCREENLY/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=chimataraghuram/SCREENLY" alt="Contributors" />
</a>

<sub>`Owner / Developer`</sub><br />
<sub>**[@chimataraghuram](https://github.com/chimataraghuram)**</sub>

<p align="center"><strong>Learn. Build. Contribute. Grow.</strong></p>

Read the license before redistributing builds or modified editions. Contributions to the official project are welcome within its terms.

## License & Legal

Screenly is free to use and open source under the [MIT License](LICENSE). Third-party dependencies retain their own licenses.

### Permitted Activities

- Inspect Screenly's source code.
- Build Screenly locally under the MIT License.
- Modify and contribute improvements under the license terms.

### Restricted Activities

- Do not misrepresent modified builds as the official Screenly release.
- Do not include private captures, credentials or personal data in redistributed examples.
- Do not claim affiliation with Chrome, Google or websites captured through the extension.

### Independent Project

Screenly is an independently developed browser extension and is not officially affiliated with, endorsed by or sponsored by Google, Chrome, Microsoft, Brave, Opera, Vivaldi, Arc or any website a user captures. Screenly does not guarantee that a captured website permits every use of its content; users are responsible for respecting applicable terms, copyright and privacy rights.

See the [disclaimer](docs/disclaimer.md) and [third-party notices](docs/third-party-notices.md) for more detail.

## Meet the Developer

<div align="center">

<img src="https://github.com/chimataraghuram.png" alt="CHIMATA RAGHURAM (TechBoy)" width="120" height="120" />

### CHIMATA RAGHURAM (TechBoy)

*👩‍💻 Built by an <img src="https://flagcdn.com/w20/in.png" width="16" alt="India" /> Indian student developer — A student never wants your data. 🔒&#xFE0E;*

<table>
  <tr>
    <td align="center" width="50%">
      <a href="https://www.linkedin.com/in/chimataraghuram/"><img src="https://img.shields.io/badge/LINKEDIN-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white" alt="LinkedIn" /></a>
      <br /><br /><strong>💼 Professional Network</strong><br />
      <sub>Let's connect, share insights &amp; discuss career opportunities</sub>
    </td>
    <td align="center" width="50%">
      <a href="https://github.com/chimataraghuram"><img src="https://img.shields.io/badge/GITHUB-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub" /></a>
      <br /><br /><strong>🐙 Open Source</strong><br />
      <sub>Browse repositories, star projects &amp; check latest commits</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <a href="mailto:chimataraghuram@gmail.com"><img src="https://img.shields.io/badge/EMAIL-EA4335?style=for-the-badge&logo=gmail&logoColor=white" alt="Email" /></a>
      <br /><br /><strong>📧 Direct Inquiries</strong><br />
      <sub>Contact TechBoy about Screenly and collaborations</sub>
    </td>
    <td align="center" width="50%">
      <a href="https://techboy.bbroot.com/"><img src="https://img.shields.io/badge/TECHBOY-0284c7?style=for-the-badge" alt="Official TechBoy website" /></a>
      <br /><br /><strong>TechBoy</strong><br />
      <sub>Software, documentation and product support</sub>
    </td>
  </tr>
</table>

*💡 For Screenly support, please use the GitHub issue tracker. For collaborations, reach out using the links above.*

**Let's build something amazing together! 🚀**

</div>

<div align="center">
<img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=700&size=14&pause=10000&color=EF4444&center=true&vCenter=true&width=240&height=28&lines=COOKED+BY+RAGHU+%E2%9D%A4%EF%B8%8F" alt="COOKED BY RAGHU ❤️" />
</div>
