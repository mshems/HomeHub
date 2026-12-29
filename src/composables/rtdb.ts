import { push, ref as dbRef, remove, set } from 'firebase/database'
import { toValue, type MaybeRefOrGetter } from 'vue'
import { useDatabase, useDatabaseList, useDatabaseObject } from 'vuefire'

/** The records under `path`. While a getter returns undefined, nothing is read. */
export const useDbList = <T>(path: MaybeRefOrGetter<string | undefined>) => {
  const db = useDatabase()
  if (typeof path === 'string') return useDatabaseList<T>(dbRef(db, path))
  return useDatabaseList<T>(() => {
    const current = toValue(path)
    return current ? dbRef(db, current) : null
  })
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
