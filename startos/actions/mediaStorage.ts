import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'
import { sdk } from '../sdk'
import { hasConfiguredMediaStorage } from '../utils'

const { InputSpec, Value } = sdk

export const mediaStorageRequired = () =>
  i18n(
    'Choose where your media libraries are stored, or give Unmanic access to a shared volume',
  )

const inputSpec = InputSpec.of({
  mediaSources: Value.multiselect({
    name: i18n('Media Storage'),
    description: i18n(
      '- FileBrowser Quantum: mounted at /mnt/filebrowser\n- NextExplorer: mounted at /mnt/nextexplorer, one folder per location, such as /mnt/nextexplorer/Files',
    ),
    values: {
      filebrowser: i18n('FileBrowser Quantum'),
      nextexplorer: i18n('NextExplorer'),
    },
    default: [],
  }),
})

export const mediaStorage = sdk.Action.withInput(
  'media-storage',

  async () => ({
    name: i18n('Media Storage'),
    description: i18n(
      'Choose which file managers hold the media libraries Unmanic processes. Each one is mounted read-write, and changing the selection restarts Unmanic. Shared volumes are not chosen here: give Unmanic access to one in StartOS and it is mounted at /mnt/volumes/<volume name>.',
    ),
    warning: null,
    allowedStatuses: 'any',
    group: null,
    visibility: 'enabled',
  }),

  inputSpec,

  async ({ effects }) => ({
    mediaSources:
      (await storeJson.read((s) => s.mediaSources).const(effects)) ?? [],
  }),

  async ({ effects, input }) => {
    const volumes = await sdk.getSharedVolumes(effects).once()
    // StartOS clears the task on any successful submission.
    if (!hasConfiguredMediaStorage(input.mediaSources, volumes))
      throw new Error(mediaStorageRequired())
    return storeJson.merge(effects, { mediaSources: input.mediaSources })
  },
)
