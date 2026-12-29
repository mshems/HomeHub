import { useDbList, useRtdb } from './rtdb'
import { unref } from 'vue'

/** The records under `path`, with the means to change them. */
export const useCollection = <T>(path: string) => {
  const { add, write, getRef, remove: dbRemove } = useRtdb()
  return {
    collection: useDbList<T>(path),
    create: (data: any) => add(path, data),
    update: (id: string, data: any) => write(`${path}/${id}`, unref(data)),
    remove: (id: string) => dbRemove(getRef(`${path}/${id}`))
  }
}
