# Permission reference

| Permission | Why Screenly needs it |
| --- | --- |
| `activeTab` | Reads the tab the user acts on for capture and page-aware actions. |
| `scripting` | Temporarily injects the selection, full-page and radial capture UI into the active page. |
| `contextMenus` | Adds the user-facing image conversion menu on right-click. |
| `downloads` | Saves an export after the user chooses a format or quick-download action. |
| `offscreen` | Runs local canvas/blob conversion and explicit clipboard writes in an offscreen document. |
| `storage` | Saves settings, optional history and temporary capture state locally. |
| `<all_urls>` | Supports capture and explicit image conversion on arbitrary websites. No background browsing profile or telemetry is created. |

Screenly does not use remote executable code, an analytics SDK, an advertising SDK, a login service or a developer backend.
