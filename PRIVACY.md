# Screenly Privacy Policy

**Effective date: 25 December 2026**

Screenly is a local-first browser extension for capturing, editing, converting and downloading images. This policy describes the current Screenly build. The maintainer is Chimata Raghuram (TechBoy), reachable at [chimataraghuram@gmail.com](mailto:chimataraghuram@gmail.com).

## What Screenly handles

Screenly may process the following on the device where it is installed:

- The active page and visible browser tab, only when you start a capture or image action.
- Page pixels used for visible, full-page and selected-area captures.
- An image URL and image bytes when you explicitly choose a right-click image conversion or enter a URL in the converter.
- Captures, annotations, settings, color history and export preferences stored in Chrome extension storage when those features are enabled.
- Clipboard contents only when you explicitly choose a copy action. Screenly writes a selected image or color to the clipboard; it does not read the clipboard.

## Where data goes

Processing, stitching, editing, format conversion and PDF generation run locally in the browser. Screenly has no developer-operated server, analytics, advertising tracker, account system or telemetry endpoint. Screenly does not sell data or use it for advertising.

When you explicitly convert an image from a remote URL, the browser requests that URL. The website hosting the image may receive the request under its own privacy policy. Screenly does not send the resulting image to the developer.

Downloads are handed to the browser's Downloads API and go to the location selected by your browser or Screenly's local preference. Captures saved in Chrome extension storage remain on the device until you remove them, clear history, disable history, uninstall the extension, or clear extension data. Files already downloaded remain under your control.

## Permissions

- `activeTab` and `scripting` let Screenly capture or temporarily render its tools on the tab you act on.
- `contextMenus` provides the right-click image menu.
- `downloads` saves an export you requested.
- `offscreen` provides local canvas, blob and clipboard processing.
- `storage` stores settings and optional local capture history.
- `<all_urls>` is used for user-requested image conversion and capture support across websites. Screenly does not continuously record browsing activity or upload page contents.

## Your choices and deletion

You can disable capture history in Settings and use **Clear history** to remove stored captures. You can clear all local extension data by uninstalling Screenly from `chrome://extensions` or by clearing the extension's site data in the browser. Downloads and clipboard entries created outside extension storage must be deleted separately by you.

## Changes and contact

Material changes will be recorded in the repository history and in the effective date above. Questions or privacy requests can be sent to [chimataraghuram@gmail.com](mailto:chimataraghuram@gmail.com) or opened as a private security report using the repository's security guidance.

This policy is informational and should be reviewed against the exact build submitted to a browser store.
