import { mediaStorage, mediaStorageRequired } from '../actions/mediaStorage'
import { setAdminPassword } from '../actions/setAdminPassword'
import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'
import { sdk } from '../sdk'
import { hasConfiguredMediaStorage } from '../utils'

export const tasks = sdk.setupOnInit(async (effects) => {
  const store = await storeJson
    .read(({ adminPassword, mediaSources }) => ({
      adminPassword,
      mediaSources,
    }))
    .const(effects)
  if (!store?.adminPassword) {
    await sdk.action.createOwnTask(effects, setAdminPassword, 'critical', {
      reason: i18n('Set the admin password before signing in'),
    })
  }
  const volumes = await sdk.getSharedVolumes(effects).const()
  if (hasConfiguredMediaStorage(store?.mediaSources ?? [], volumes)) {
    await sdk.action.clearTask(effects, `${sdk.manifest.id}:${mediaStorage.id}`)
  } else {
    await sdk.action.createOwnTask(effects, mediaStorage, 'critical', {
      reason: mediaStorageRequired(),
    })
  }
})
