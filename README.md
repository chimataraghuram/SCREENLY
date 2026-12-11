# Screenly

**Screenly** is a Chromium Manifest V3 browser extension (Chrome, Edge, Brave, Arc) for capturing **Visible Page**, **Full Page**, and **Selected Area** screenshots, plus right-clicking **any image on any website** to save or convert it into **PNG**, **JPG**, **WebP**, or **PDF**.

---

## Features

- **Visible Page Capture:** Instant screenshot of the current browser viewport.
- **Full Page Capture:** Automatically scrolls and stitches the entire page while hiding `fixed` / `sticky` headers after the first frame so they don't repeat.
- **Selected Area Capture:** Interactive drag-to-select overlay with live pixel dimensions (`W × H`) and `Esc` to cancel.
- **Right-Click Web Image Menu:** Right-click any image on any website -> **Screenly — Save Image As**:
  - Save as **PNG**
  - Save as **JPG**
  - Save as **WebP**
  - Save as **PDF**
  - **Copy Image to Clipboard**
- **Preview & Export Tab:** Inspect captures before saving, switch export formats without re-capturing, or enable **Quick download** in the popup to save immediately.

---

## Tech Stack

- **Manifest V3** (`activeTab`, `scripting`, `contextMenus`, `downloads`, `offscreen`, `storage`)
- **TypeScript** + **Vite**
- **jsPDF** for client-side PDF generation
- **Vitest** for unit testing

---

## Development & Build

```bash
git clone https://github.com/chimataraghuram/Screenly.git
cd Screenly
npm install
npm run test
npm run build
```

## Load in Chrome / Edge / Brave

1. Run `npm run build` (outputs the extension bundle to `dist/`).
2. Open `chrome://extensions` (or `edge://extensions`).
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the `dist/` folder.
