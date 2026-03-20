# Dragging assets into Unreal Engine (macOS)

Assetman materializes cloud files to a local cache under the app data directory, then exposes a **real filesystem path** for drag-and-drop.

## Recommended flow

1. Select a **file** in the grid (not a folder).
2. Click **Prepare drag (Unreal)**. This downloads/copies the file to the local cache (for Mega.nz via MEGAcmd) or resolves the path (for local storages).
3. When the row shows **ready**, drag the file row into Unreal’s Content Browser or viewport.

## Platform notes

- HTML5 drag data includes `text/plain` (absolute path) and `text/uri-list` (`file://…`). Some hosts only accept one of these.
- Unreal’s acceptance of drags from a WebView can vary by version and OS. If a drag is ignored, use the path from **Prepare drag** and import manually, or fall back to copying from the revealed cache path in Finder.

## MEGAcmd

Mega.nz operations require **MEGAcmd** running on your machine and `mega-ls` / `mega-get` / `mega-put` available (default prefix `mega-`).
