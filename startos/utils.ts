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
import { storeJson, StoreType } from './fileModels/store.json'

export const uiPort = 8888
export const uiHostId = 'main'
export const adminUsername = 'admin'
// Shared media paths must match Sonarr, Radarr, qBittorrent and Jellyfin.
export const filebrowserMountpoint = '/mnt/filebrowser'
export const nextexplorerMountpoint = '/mnt/nextexplorer'
// Every granted shared volume is mounted here under its name, the path
// Sonarr, Radarr, qBittorrent and Jellyfin use for it.
export const sharedVolumePath = (name: string) => `/mnt/volumes/${name}`

export function hasConfiguredMediaStorage(
  fileManagers: readonly string[],
  grants: readonly T.GrantedSharedVolume[],
) {
  return fileManagers.length > 0 || grants.length > 0
}

export type SharedVolume = { id: string; name: string; mounted: boolean }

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

type LibraryConfig = { id: number; path: string; enable_inotify: boolean }
type PendingTask = { id: number; abspath: string; library_id: number }

async function pendingTasks() {
  const { results } = await api<{ results: PendingTask[] }>('/pending/tasks', {
    start: 0,
    length: 1_000_000,
  })
  return results
}

/**
 * Moves the library paths and pending tasks Unmanic recorded under a renamed
 * volume's former mount path to its current one. Resolves whether Unmanic
 * must restart for its file monitor to watch a moved library.
 *
 * The plan is saved before Unmanic is written to, so a retry keeps each
 * library and task on its original volume even when names are reused.
 */
export async function followRenamedVolumes(
  effects: T.Effects,
  volumes: SharedVolume[],
): Promise<boolean> {
  const state = await storeJson
    .read((s) => ({
      names: s.sharedVolumeNames,
      pending: s.sharedVolumeRename,
    }))
    .once()
  const granted = new Map(volumes.map((v) => [v.id, v]))
  const names = Object.fromEntries(volumes.map(({ id, name }) => [id, name]))
  const known = Object.fromEntries(
    volumes.map(({ id, name }) => [id, state?.names[id] ?? name]),
  )
  const previous = state?.pending ?? { volumeIds: [], libraries: [], tasks: [] }
  const volumeIds = previous.volumeIds.filter((id) => granted.has(id))
  const renamed = volumes.flatMap(({ id, name }) =>
    known[id] === name || volumeIds.includes(id)
      ? []
      : [{ id, from: sharedVolumePath(known[id]) }],
  )
  let restart = false

  if (volumeIds.length || renamed.length) {
    const trim = (path: string) => path.replace(/\/+$/, '')
    const locate = (path: string) => {
      for (const { id, from } of renamed)
        if (path === from || path.startsWith(`${from}/`))
          return { volumeId: id, suffix: path.slice(from.length) }
      return null
    }
    const targetPath = (volumeId: string, suffix: string) =>
      sharedVolumePath(granted.get(volumeId)!.name) + suffix

    const { libraries } = await api<{ libraries: LibraryConfig[] }>(
      '/settings/libraries',
    )
    const previousLibraries = new Map(previous.libraries.map((l) => [l.id, l]))
    const libraryMoves = libraries.flatMap((library) => {
      const current = trim(library.path)
      const saved = previousLibraries.get(library.id)
      // A path outside the plan's history is a change the user made.
      if (saved && saved.paths.includes(current))
        return granted.has(saved.volumeId)
          ? [{ library, current, entry: saved }]
          : []
      const location = locate(current)
      return location
        ? [
            {
              library,
              current,
              entry: { ...location, id: library.id, paths: [current] },
            },
          ]
        : []
    })

    const tasks = await pendingTasks()
    const plannedTaskIds = new Set(previous.tasks.flatMap((t) => t.taskIds))
    const pending = {
      volumeIds: [...volumeIds, ...renamed.map((v) => v.id)],
      libraries: libraryMoves.map(({ entry }) => entry),
      tasks: [
        ...previous.tasks.filter((t) => granted.has(t.volumeId)),
        ...tasks.flatMap((task) => {
          if (plannedTaskIds.has(task.id)) return []
          const location = locate(task.abspath)
          return location
            ? [{ ...location, libraryId: task.library_id, taskIds: [task.id] }]
            : []
        }),
      ],
    }
    const savePending = () =>
      storeJson.update(effects, (store) =>
        store
          ? { ...store, sharedVolumeNames: known, sharedVolumeRename: pending }
          : null,
      )
    await savePending()

    const unavailable = volumes.filter(
      (v) => pending.volumeIds.includes(v.id) && !v.mounted,
    )
    if (unavailable.length) {
      console.warn(
        `Shared-volume rename waits for: ${unavailable.map((v) => v.name).join(', ')}`,
      )
      return false
    }

    for (const { library, current, entry } of libraryMoves) {
      const target = targetPath(entry.volumeId, entry.suffix)
      if (target === current) continue
      await api('/settings/library/write', {
        library_config: { id: library.id, path: target },
      })
      if (!entry.paths.includes(target)) entry.paths.push(target)
      await savePending()
      if (library.enable_inotify) restart = true
    }

    const taskIds = new Map(tasks.map((t) => [t.abspath, t.id]))
    const pendingIds = new Set(tasks.map((t) => t.id))
    for (const entry of pending.tasks) {
      const target = targetPath(entry.volumeId, entry.suffix)
      let keep = taskIds.get(target) ?? null
      if (keep === null) {
        try {
          keep = (
            await api<{ id: number }>('/pending/create', {
              path: target,
              library_id: entry.libraryId,
            })
          ).id
        } catch (e) {
          // The old path can never be processed either.
          console.warn(
            `Dropping pending task for ${target}: ${e instanceof Error ? e.message : String(e)}`,
          )
        }
      }
      if (keep !== null && !entry.taskIds.includes(keep)) {
        entry.taskIds.push(keep)
        await savePending()
      }
      const stale = entry.taskIds.filter(
        (id) => id !== keep && pendingIds.has(id),
      )
      if (stale.length)
        await api('/pending/tasks', { id_list: stale }, 'DELETE')
    }
  }

  if (
    state?.pending ||
    JSON.stringify(names) !== JSON.stringify(state?.names ?? {})
  )
    await storeJson.update(effects, (store) =>
      store
        ? { ...store, sharedVolumeNames: names, sharedVolumeRename: null }
        : null,
    )
  for (const { id, name } of volumes)
    if (known[id] !== name)
      console.info(
        `Shared volume renamed: ${sharedVolumePath(known[id])} -> ${sharedVolumePath(name)}`,
      )
  return restart
}
