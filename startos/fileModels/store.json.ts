import { FileHelper, z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'

// 'removing' persists a disconnect until the plugin is gone from Unmanic.
const connection = z.enum(['off', 'on', 'removing']).catch('off')

const sharedVolumeLocation = z.looseObject({
  volumeId: z.string(),
  suffix: z.string(),
})

const shape = z.looseObject({
  adminPassword: z.string().nullable().catch(null),
  mediaSources: z.array(z.enum(['filebrowser', 'nextexplorer'])).catch([]),
  sonarr: connection,
  radarr: connection,
  jellyfin: connection,
  // New grants get an initial name; a pending rename keeps the previous one.
  sharedVolumeNames: z.record(z.string(), z.string()).catch({}),
  sharedVolumeRename: z
    .looseObject({
      volumeIds: z.array(z.string()),
      libraries: z.array(
        sharedVolumeLocation.extend({
          id: z.number(),
          paths: z.array(z.string()),
        }),
      ),
      tasks: z.array(
        sharedVolumeLocation.extend({
          libraryId: z.number(),
          taskIds: z.array(z.number()),
        }),
      ),
    })
    .nullable()
    .catch(null),
})

export const storeJson = FileHelper.json(
  { base: sdk.volumes.startos, subpath: '/store.json' },
  shape,
)

export type StoreType = z.infer<typeof shape>
