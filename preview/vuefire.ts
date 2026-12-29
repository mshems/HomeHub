// Offline stand-in for VueFire, mirroring how its Realtime Database bindings behave.
import { currentUser, getAuth } from './auth'
import { onValue, type PreviewRef, type PreviewSnapshot } from './database'
import {
  getCurrentScope,
  isRef,
  onScopeDispose,
  ref,
  shallowRef,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type Plugin,
  type Ref
} from 'vue'

export const VueFire: Plugin = { install: () => {} }
export const VueFireAuthWithDependencies = () => {}
export const useCurrentUser = () => currentUser
export const getCurrentUser = async () => currentUser.value
export const useFirebaseAuth = () => getAuth()
export const useDatabase = () => ({})

// As in VueFire, `id` is not enumerable, so spreading a record leaves it out.
const toRecord = (snapshot: PreviewSnapshot) => {
  const value = snapshot.val()
  return typeof value === 'object'
    ? Object.defineProperty(value, 'id', { value: snapshot.key })
    : { $value: value, id: snapshot.key }
}

type Source = MaybeRefOrGetter<PreviewRef | null | undefined>

const bind = <T>(source: Source, isList: boolean, { reset = false } = {}) => {
  const data = ref<any>(isList ? [] : undefined) as Ref<T>
  const pending = ref(false)
  const error = ref<Error>()
  const promise = shallowRef<Promise<any>>()
  let unbind = () => {}

  const rebind = () => {
    unbind()
    unbind = () => {}
    const reference = toValue(source)
    promise.value = new Promise((resolve) => {
      if (!reference) {
        pending.value = false
        return resolve(null)
      }
      pending.value = true
      let records = new Map<string | null, { json: string; record: unknown }>()
      let loaded = false
      const stopListening = onValue(reference, (snapshot) => {
        if (isList) {
          const next: typeof records = new Map()
          snapshot.forEach((child) => {
            const json = JSON.stringify(child.val())
            const previous = records.get(child.key)
            next.set(
              child.key,
              previous?.json === json ? previous : { json, record: toRecord(child) }
            )
          })
          records = next
          const list = [...records.values()].map(({ record }) => record)
          // Later changes are applied in place, like VueFire's child listeners.
          if (loaded) (data.value as unknown[]).splice(0, Infinity, ...list)
          else data.value = list as T
        } else {
          data.value = (snapshot.exists() ? toRecord(snapshot) : null) as T
        }
        loaded = true
        pending.value = false
        resolve(data.value)
      })
      unbind = () => {
        stopListening()
        if (reset) data.value = (isList ? [] : null) as T
      }
    })
  }

  const stopWatching = isRef(source) || typeof source === 'function' ? watch(source, rebind) : null
  rebind()

  const stop = () => {
    stopWatching?.()
    unbind()
  }
  if (getCurrentScope()) onScopeDispose(stop)

  return Object.defineProperties(data, {
    data: { get: () => data },
    error: { get: () => error },
    pending: { get: () => pending },
    promise: { get: () => promise },
    stop: { get: () => stop }
  })
}

export const useDatabaseList = <T>(source: Source, options?: { reset?: boolean }) =>
  bind<T[]>(source, true, options)

export const useDatabaseObject = <T>(source: Source, options?: { reset?: boolean }) =>
  bind<T | null | undefined>(source, false, options)
