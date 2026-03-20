# Assetman

Desktop asset manager for gamedev files, backed by pluggable storages. Built with **Tauri 2** (Rust) and **React** (TypeScript).

## Features

- **Storages**: Mega.nz (via MEGAcmd) and **local folder** (for development).
- **SQLite** configuration under the app data directory (`assetman.db`).
- **Root path per storage**: only content under the configured root is navigated.
- **Finder-style shell**: toolbar, folder tree, virtualized grid with extension badges and type icons.
- **Import** into the current folder (Mega: `mega-put`, local: file copy).
- **Prepare drag** for Unreal: materialize to cache, then drag when the row is **ready**. See [docs/UNREAL.md](docs/UNREAL.md).

## Development

```bash
npm install
npm run tauri dev
```

If `tauri build` fails with `--ci` / invalid value `1`, unset `CI` in your environment (some CI systems export `CI=1` locally):

`env -u CI npm run tauri build`

## Tests

```bash
cargo test --manifest-path src-tauri/Cargo.toml
npm run test
```

## Requirements (Mega.nz)

- MEGAcmd installed and running.
- Non-interactive tools on `PATH` (e.g. `mega-ls`, `mega-get`, `mega-put`), or set a custom prefix in the storage dialog.

## Project layout

- `src/` — React UI, typed `invoke` wrappers in `src/api/tauri.ts`, domain types in `src/types/`.
- `src-tauri/src/` — SQLite, storage backends (`storage/local.rs`, `storage/mega.rs`), Tauri commands.
