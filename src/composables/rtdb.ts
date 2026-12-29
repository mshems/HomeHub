import {
  endAt,
  onValue,
  orderByChild,
  orderByKey,
  push,
  query,
  ref as dbRef,
  remove,
  set,
  startAt
} from 'firebase/database'
import { getCurrentScope, onScopeDispose, toValue, type MaybeRefOrGetter } from 'vue'
import { useDatabase, useDatabaseList, useDatabaseObject } from 'vuefire'

import { createKeeper } from '@/lib/keepLoaded'

const keepLoaded = createKeeper(5 * 60 * 1000)

export interface ListRange {
  /** The field to go by, which the database rules must index. Goes by key if not given. */
  by?: string
  from?: MaybeRefOrGetter<string | number | undefined>
  to?: MaybeRefOrGetter<string | number | undefined>
}

/**
 * The records under `path`, or only those in a range, both ends included. While a path getter
 * returns undefined, nothing is read. When the range changes, the old records stay until the new
 * ones have loaded.
 */
export const useDbList = <T>(
  path: MaybeRefOrGetter<string | undefined>,
  { by, from, to }: ListRange = {}
) => {
  const db = useDatabase()
  const getSource = () => {
    const current = toValue(path)
    if (!current) return null
    const reference = dbRef(db, current)
    const start = toValue(from)
    const end = toValue(to)
    if (start === undefined && end === undefined) return reference
    return query(
      reference,
      by ? orderByChild(by) : orderByKey(),
      ...(start === undefined ? [] : [startAt(start)]),
      ...(end === undefined ? [] : [endAt(end)])
    )
  }

  // Before the list is bound, as it has to be kept before the list lets go of it.
  if (!import.meta.env.SSR && getCurrentScope()) {
    onScopeDispose(() => {
      const source = getSource()
      if (!source || list.pending.value || list.error.value) return
      const ignore = () => {}
      const key = JSON.stringify([toValue(path), by, toValue(from), toValue(to)])
      keepLoaded(key, () => onValue(source, ignore, ignore))
    })
  }
  const list = useDatabaseList<T>(getSource)
  return list
}

/**
 * The record at `path`. With a getter, the record is cleared whenever the path changes, and
 * nothing is read while the path is undefined.
 */
export const useDbObject = <T>(path: MaybeRefOrGetter<string | undefined>) => {
  const db = useDatabase()
  if (typeof path === 'string') return useDatabaseObject<T>(dbRef(db, path))
  return useDatabaseObject<T>(
    () => {
      const current = toValue(path)
      return current ? dbRef(db, current) : null
    },
    { reset: true }
  )
}

/** The record with ID `id` under `path`, or nothing while there is no ID. */
export const useDbRecord = <T>(path: string, id: MaybeRefOrGetter<string | undefined>) =>
  useDbObject<T>(() => {
    const current = toValue(id)
    return current ? `${path}/${current}` : undefined
  })

export const useRtdb = () => {
  const db = useDatabase()
  const getRef = (path: string) => dbRef(db, path)
  const write = (path: string, payload: any) => set(getRef(path), payload)
  const add = async (path: string, payload: any) => {
    const newItemRef = push(getRef(path))
    await set(newItemRef, payload)
    return newItemRef
  }
  return { write, add, remove, getRef }
}
