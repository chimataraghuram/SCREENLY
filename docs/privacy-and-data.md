# Privacy & Data Handling

This guide summarizes how Screenly handles data. The full legal text is [PRIVACY.md](../PRIVACY.md).

## Where data lives

| Data type | Where it is stored | Who can access it |
| :--- | :--- | :--- |
| Preferences and theme | Chrome extension storage | Screenly on this device |
| Optional capture history | Chrome extension storage | Screenly on this device |
| Active-tab pixels | Browser memory during a user action | Screenly's local processing flow |
| Exported files | Browser download location chosen by you | You and anyone with access to that location |
| Copied image or color | System clipboard after an explicit action | Any app allowed to read the clipboard |

Screenly has no developer-operated storage or upload service. Remote image conversion sends a browser request to the URL you selected; the image host controls its own logs and policy.

## How to delete data

1. Open Screenly Settings and select **Clear history**.
2. Disable history if you do not want future captures retained locally.
3. Uninstall Screenly or clear its extension data to remove extension storage.
4. Remove downloaded files and clipboard entries separately if you no longer want them.
