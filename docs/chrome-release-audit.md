# Chrome Web Store release audit

Run this checklist against the exact commit and unpacked build that will be uploaded. The name and icon remain provisional until branding is approved.

## Build and repository

- [ ] `npm ci` succeeds on a clean checkout.
- [ ] `npm test` passes.
- [ ] `npm run build` passes.
- [ ] `dist/manifest.json` contains the intended version, description, icons and permissions.
- [ ] No secrets, personal captures, source maps or ZIP files are committed.
- [ ] `dist/` is loaded in Chrome and the reviewer walkthrough works.

## Store dashboard

- [ ] Publisher identity, contact email and 2-Step Verification are complete.
- [ ] Listing title, short description, detailed description and category match `docs/chrome-store-listing.md`.
- [ ] Privacy policy URL points to `PRIVACY.md` on the final default branch.
- [ ] Five screenshots are clean, original and show the current build.
- [ ] Data-use answers match the final build; declare website content and user activity as applicable.
- [ ] Remote hosted code is answered **No** for the bundled production build.
- [ ] No claim implies that Screenly uploads captures or provides cloud storage.

## Reviewer smoke test

Capture a visible page, a full page and a selected rectangle. Open Preview, crop or annotate, export PNG and PDF, and clear history. Right-click a public image and try conversion. Confirm no login is requested, the extension remains usable offline for local captures, and no request is made to a Screenly server.

## Known submission boundary

The repository cannot submit or publish the Chrome Web Store item. A publisher must upload the exact `dist/` ZIP through the Chrome Developer Dashboard after reviewing the final manifest, screenshots, privacy declarations and account verification. The ZIP is intentionally not committed here.
