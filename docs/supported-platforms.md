# Supported Platforms

Screenly's primary target is desktop Google Chrome with Manifest V3. Other Chromium browsers may load the unpacked build, but a successful Chrome build does not certify every browser's capture behavior.

| Browser | Status | Notes |
| :--- | :--- | :--- |
| Google Chrome | Primary | Chrome Web Store submission target |
| Microsoft Edge | Manual target | Chromium MV3; install the unpacked `dist/` build |
| Brave | Manual target | Browser privacy settings may affect page behavior |
| Opera / Vivaldi | Manual targets | Chromium-compatible build target |
| Arc / Chromium | Manual targets | Chromium-compatible build target |
| Firefox / Safari | Not claimed | Separate packages are not included in this release |

Browser-internal pages, store pages, extension pages and restricted URLs may prevent capture or script injection. Screenly is intended for desktop browsers; mobile browser support is not claimed.
