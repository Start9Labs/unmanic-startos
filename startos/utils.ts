import {
  uiHostId as jellyfinHostId,
  uiPort as jellyfinPort,
} from 'jellyfin-startos/startos/utils'
import {
  uiHostId as radarrHostId,
  uiPort as radarrPort,
} from 'radarr-startos/startos/utils'
import {
  uiHostId as sonarrHostId,
  uiPort as sonarrPort,
} from 'sonarr-startos/startos/utils'
import { T } from '@start9labs/start-sdk'
import { StoreType } from './fileModels/store.json'

export const uiPort = 8888
export const uiHostId = 'main'
export const adminUsername = 'admin'
// Shared media paths must match Sonarr, Radarr, qBittorrent and Jellyfin.
export const filebrowserMountpoint = '/mnt/filebrowser'
export const nextexplorerMountpoint = '/mnt/nextexplorer'
export const sharedVolumePath = (name: string) => `/mnt/volumes/${name}`

export function hasConfiguredMediaStorage(
  fileManagers: readonly string[],
  grants: readonly T.GrantedSharedVolume[],
) {
  return fileManagers.length > 0 || grants.length > 0
}

export type SharedVolume = { id: string; name: string; mounted: boolean }

const unmanicConfig = '/config/.unmanic/config'

export const integrationIds = ['sonarr', 'radarr', 'jellyfin'] as const
export type IntegrationId = (typeof integrationIds)[number]
export type Connection = StoreType[IntegrationId]

export const integrations: Record<
  IntegrationId,
  {
    title: string
    hostId: string
    port: number
    pluginId: string
    mountpoint: string
    settings: (url: string, apiKey: string) => Record<string, string>
  }
> = {
  sonarr: {
    title: 'Sonarr',
    hostId: sonarrHostId,
    port: sonarrPort,
    pluginId: 'notify_sonarr',
    mountpoint: '/mnt/sonarr',
    settings: (url, apiKey) => ({ host_url: url, api_key: apiKey }),
  },
  radarr: {
    title: 'Radarr',
    hostId: radarrHostId,
    port: radarrPort,
    pluginId: 'notify_radarr',
    mountpoint: '/mnt/radarr',
    settings: (url, apiKey) => ({ host_url: url, api_key: apiKey }),
  },
  jellyfin: {
    title: 'Jellyfin',
    hostId: jellyfinHostId,
    port: jellyfinPort,
    pluginId: 'notify_jellyfin',
    mountpoint: '/mnt/jellyfin',
    settings: (url, apiKey) => ({
      'Jellyfin URL': url,
      'Jellyfin API Key': apiKey,
    }),
  },
}

type PluginSetting = { key: string; value: unknown }

async function api<A>(
  path: string,
  body?: unknown,
  method = body === undefined ? 'GET' : 'POST',
): Promise<A> {
  const res = await fetch(`http://127.0.0.1:${uiPort}/unmanic/api/v2${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`${path}: ${res.status} ${text}`)
  return JSON.parse(text || 'null')
}

async function installedPlugin(pluginId: string) {
  const { results } = await api<{
    results: { id: number; plugin_id: string }[]
  }>('/plugins/installed', { start: 0, length: 1000 })
  return results.find((p) => p.plugin_id === pluginId) ?? null
}

// Leaves every setting it is not given as the user set it.
export async function connectPlugin(
  pluginId: string,
  values: Record<string, string>,
) {
  if (!(await installedPlugin(pluginId)))
    await api('/plugins/install', { plugin_id: pluginId })
  const { settings } = await api<{ settings: PluginSetting[] }>(
    '/plugins/info',
    { plugin_id: pluginId, prefer_local: true },
  )
  if (settings.every((s) => !(s.key in values) || s.value === values[s.key]))
    return
  // Unmanic may reset any submitted supporter-only setting.
  await api('/plugins/settings/update', {
    plugin_id: pluginId,
    settings: settings
      .filter((s) => s.key in values)
      .map((s) => ({ ...s, value: values[s.key] })),
  })
}

export async function removePlugin(pluginId: string) {
  const plugin = await installedPlugin(pluginId)
  if (plugin) await api('/plugins/remove', { id_list: [plugin.id] }, 'DELETE')
}

/**
 * Records granted volume IDs and reconciles Unmanic's database paths and default
 * library setting. Run before Unmanic starts, including its first launch.
 * Revoked volumes' paths stay detached until the same ID is granted again.
 */
export const followRenamesCommand = (
  volumes: SharedVolume[],
): [string, ...string[]] => [
  'python3',
  '-c',
  followRenamesScript,
  unmanicConfig,
  JSON.stringify(
    Object.fromEntries(
      volumes.map(({ id, name }) => [id, sharedVolumePath(name)]),
    ),
  ),
]

const followRenamesScript = `
import json, os, sqlite3, stat, sys, tempfile
from contextlib import suppress

config, granted = sys.argv[1], json.loads(sys.argv[2])
db_path = os.path.join(config, 'unmanic.db')
settings_path = os.path.join(config, 'settings.json')
if not os.path.exists(db_path):
    if not granted:
        sys.exit(0)
    os.makedirs(config, exist_ok=True)

db = sqlite3.connect(db_path, isolation_level=None)
db.execute('PRAGMA synchronous = EXTRA')
db.execute('BEGIN IMMEDIATE')
db.execute('CREATE TABLE IF NOT EXISTS startos_shared_volumes (id TEXT PRIMARY KEY, path TEXT NOT NULL)')
db.execute('CREATE TABLE IF NOT EXISTS startos_library_path (path TEXT NOT NULL)')
recorded = dict(db.execute('SELECT id, path FROM startos_shared_volumes'))
paths = {i: granted.get(i, f'/mnt/volumes-detached/{i}') for i in recorded}
paths.update(granted)
moves = {recorded[i]: paths[i] for i in recorded if recorded[i] != paths[i]}

def moved(path):
    for old, new in moves.items():
        if path == old or path.startswith(old + '/'):
            return new + path[len(old):]
    return None

tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
for table, column, unique in [
    ('libraries', 'path', False),
    ('tasks', 'abspath', True),
    ('completedtasks', 'abspath', False),
    ('file_metadata_paths', 'path', False),
]:
    if not moves or table not in tables:
        continue
    rows = list(db.execute(f'SELECT rowid, {column} FROM {table}'))
    updates = [(rowid, moved(path)) for rowid, path in rows if path]
    updates = [(rowid, path) for rowid, path in updates if path is not None]
    if unique:
        targets, moving = {p for _, p in updates}, {r for r, _ in updates}
        for rowid, path in rows:
            if path in targets and rowid not in moving:
                db.execute(f'DELETE FROM {table} WHERE rowid = ?', (rowid,))
        for rowid, _ in updates:
            db.execute(f'UPDATE {table} SET {column} = ? WHERE rowid = ?', (f'startos-rename-{rowid}', rowid))
    for rowid, path in updates:
        db.execute(f'UPDATE {table} SET {column} = ? WHERE rowid = ?', (path, rowid))

# The journal owns the library path until settings.json is durable.
pending = db.execute('SELECT path FROM startos_library_path').fetchone()
pending_path = pending[0] if pending else None
if pending_path is not None or (moves and os.path.exists(settings_path)):
    with open(settings_path, encoding='utf-8') as f:
        settings = json.load(f)
        settings_stat = os.fstat(f.fileno())
    current = pending_path if pending_path is not None else settings.get('library_path') or ''
    target = moved(current)
    if target is not None:
        pending_path = target
        db.execute('DELETE FROM startos_library_path')
        db.execute('INSERT INTO startos_library_path VALUES (?)', (pending_path,))

if paths != recorded:
    db.execute('DELETE FROM startos_shared_volumes')
    db.executemany('INSERT INTO startos_shared_volumes VALUES (?, ?)', paths.items())
db.execute('COMMIT')

if pending_path is not None:
    settings['library_path'] = pending_path
    fd, temp_path = tempfile.mkstemp(prefix='.settings-', dir=config)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            json.dump(settings, f, indent=4)
            os.fchown(f.fileno(), settings_stat.st_uid, settings_stat.st_gid)
            os.fchmod(f.fileno(), stat.S_IMODE(settings_stat.st_mode))
            f.flush()
            os.fsync(f.fileno())
        os.replace(temp_path, settings_path)
        dir_fd = os.open(config, os.O_RDONLY | os.O_DIRECTORY)
        try:
            os.fsync(dir_fd)
        finally:
            os.close(dir_fd)
    finally:
        with suppress(FileNotFoundError):
            os.unlink(temp_path)
    db.execute('DELETE FROM startos_library_path')
db.close()

owner = os.stat(config)
for name in ['unmanic.db', 'unmanic.db-wal', 'unmanic.db-shm', 'unmanic.db-journal']:
    path = os.path.join(config, name)
    if os.path.exists(path):
        os.chown(path, owner.st_uid, owner.st_gid)
for old, new in moves.items():
    print(f'Moved recorded paths: {old} -> {new}')
`
