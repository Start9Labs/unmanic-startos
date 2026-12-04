# AGENTS.md

This is a StartOS service-package repository — it builds a `.s9pk` for StartOS.

Develop it inside a StartOS packaging workspace created by `start-cli s9pk init-workspace`,
which provides the packaging guide and agent context one level up. If you're reading this in a
bare clone with no workspace, the full guide is at <https://docs.start9.com/packaging>.

## This repo

- **Build a variant with `make generic-x86`, `make nvidia-arm` and so on**; bare `make x86` packs the generic variant under its unsuffixed name.
- **Keep `hardwareAcceleration` identical across variants.** The registry rejects a second variant whose metadata differs; only `hardwareRequirements` and `nvidiaContainer` may vary.
- **Write Unmanic's own state through its API, never its files,** except `follow-renames`' path rewrite, which must run before Unmanic starts. Plugin settings are rewritten by the running app.
- **Adding an integration means editing five places in step:** `integrations` in `startos/utils.ts`, `mountPublic` in `startos/main.ts`, a `sdk.Dependency.optional` entry in `startos/dependencies.ts`, an export in `startos/actions/connect.ts`, and a field in `startos/fileModels/store.json.ts`.
- **Never change `sharedVolumePath`:** Sonarr, Radarr, qBittorrent and Jellyfin mount each shared volume at the same path, and the notify plugins send Unmanic's path to them.
- **Keep the volume record in `unmanic.db` and update it in the rewrite's transaction:** a record written separately can be applied twice after an interruption, sending a chained rename's paths to the wrong volume.
