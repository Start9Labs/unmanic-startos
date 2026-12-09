# Unmanic

Unmanic rewrites your media files in place. Before you point a library at media you care about, try your plugin flow on a test folder.

## Documentation

- [Getting started](https://github.com/Unmanic/unmanic-documentation/blob/master/docs/using_unmanic/getting_started.mdx) — the upstream first-steps guide.
- [Workflow](https://github.com/Unmanic/unmanic-documentation/blob/master/docs/using_unmanic/workflow.mdx) — how a file moves from a library scan through the plugin flow to its replacement.
- [Configuring libraries](https://github.com/Unmanic/unmanic-documentation/blob/master/docs/configuration/libraries/configure_libraries.mdx) — library paths, the scanner, file monitoring and per-library plugin flows.
- [Workers](https://github.com/Unmanic/unmanic-documentation/blob/master/docs/configuration/workers.mdx) — worker groups and schedules.
- [Plugins](https://github.com/Unmanic/unmanic-documentation/blob/master/docs/configuration/plugins/overview.mdx) — installing and configuring plugins.

## What you get on StartOS

- A **Web UI** interface for the Unmanic dashboard and settings, behind a login that StartOS enforces.
- Access to every **shared volume** you give Unmanic, at `/mnt/volumes/<volume name>`, and read-write access to the media you keep in **FileBrowser Quantum** and/or **NextExplorer**, at `/mnt/filebrowser` and `/mnt/nextexplorer`. These are the same paths Sonarr, Radarr, qBittorrent and Jellyfin use.
- One-click connections to **Sonarr**, **Radarr** and **Jellyfin** on this server, so each of them rescans a file after Unmanic changes it. You don't need to enter any addresses or API keys.
- Access to your server's graphics hardware for hardware-accelerated encoding, where your server has a supported GPU.

## Getting set up

1. Give Unmanic access to the shared volume that holds your media, read/write, in StartOS. Or install **FileBrowser Quantum** or **NextExplorer**, put your media there, and tick it in the **Media Storage** task. Granting a volume completes the Media Storage task for you.
2. Give Sonarr, Radarr and Jellyfin access to the same volume, if you connect them, so that all of them see your files at the same path.
3. Run the **Set Admin Password** task. Copy the username and password it shows you.
4. Start Unmanic and open the **Web UI**. Sign in with those credentials when your browser asks.
5. In **Settings → Workers**, add a worker group with at least one worker. A fresh Unmanic has no workers, and files stay in the pending list until you add some.
6. In **Settings → Library**, set the library path to a folder under `/mnt/volumes`, `/mnt/filebrowser` or `/mnt/nextexplorer`, such as `/mnt/volumes/Media/TV` or `/mnt/filebrowser/tv`. Turn on the library scanner or file monitor if you want new files picked up automatically.
7. In **Settings → Plugins**, install the plugins you want, such as **Transcode Video Files**, then add them to the library's plugin flow.

## Using Unmanic

### Web UI

The dashboard shows the pending list, active workers and completed tasks. Settings, libraries and plugins are all managed here. Your browser asks for the admin username and password the first time you open it.

### Shared volumes

Each shared volume you give Unmanic access to appears at `/mnt/volumes/<volume name>`. Giving, removing or changing access restarts Unmanic.

- **Read/write** lets Unmanic replace, rename and delete the files on that volume that your plugin flow processes. This is what Unmanic needs to do its job.
- **Read-only** lets Unmanic scan the volume, but it cannot replace, rename or delete files there.

If you rename a volume, your libraries and pending jobs follow its new name. If you put your worker cache on that volume, it follows the rename too. Jobs that use it need read/write access to that volume. If you remove Unmanic's access to a volume, libraries on it stop finding files, even if you later give a different volume the same name. Giving the same volume access again brings them back. A plugin setting that contains a path, such as a webhook rule, keeps the old name; update it yourself. If a volume is offline when Unmanic starts, the **Shared Volumes** status names it and its libraries find nothing until it is back.

A StartOS backup of Unmanic does not include the files on a shared volume. Back up the volume itself.

### Connecting Sonarr, Radarr and Jellyfin

1. Run **Connect Sonarr**, **Connect Radarr** or **Connect Jellyfin**. Unmanic restarts, then installs that service's notify plugin and fills in its address and API key.
2. In the Unmanic Web UI, open your library's plugin flow and add **Notify Sonarr**, **Notify Radarr** or **Notify Jellyfin** to it. Unmanic runs a plugin only for libraries whose flow includes it.

The **Integrations** status on the Dashboard tab shows which services are connected, or why a connection could not be set up. Plugins download from the Unmanic plugin repository, so Unmanic needs internet access to connect a service.

Running the same action again disconnects that service. Unmanic removes its notify plugin and its place in your library flows, but keeps the saved global and per-library settings. Reconnecting reuses those settings; add the plugin to your library flows again.

If you change a notify plugin's settings for one particular library, that library keeps your settings and does not receive updated connection details.

### Actions

- **Set Admin Password** — generates a new password for the Web UI and shows it. Your old password stops working at once.
- **Media Storage** — choose which file managers Unmanic can read and write. Unmanic restarts. Shared volumes aren't chosen here; you can leave it empty once Unmanic has access to one.
- **Connect / Disconnect Sonarr, Radarr, Jellyfin** — see above. Unmanic restarts, stopping any file it is processing.

## Limitations

- **Free Unmanic is limited to two libraries.** More need an Unmanic supporter account.
- **Media paths are fixed.** Unmanic sees your media only under `/mnt/volumes`, `/mnt/filebrowser` and `/mnt/nextexplorer`.
- **Shared volumes need StartOS 0.4.3 or later.**
