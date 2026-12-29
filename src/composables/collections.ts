import { useDbList, useRtdb } from './rtdb'
import { unref } from 'vue'

/** The means to change the records under `path`, without loading them. */
export const useCollectionWriter = (path: string) => {
  const { add, write, getRef, remove } = useRtdb()
  return {
    create: (data: any) => add(path, data),
    update: (id: string, data: any) => write(`${path}/${id}`, unref(data)),
    remove: (id: string) => remove(getRef(`${path}/${id}`))
  }
}

/** The records under `path`, with the means to change them. */
export const useCollection = <T>(path: string) => ({
  collection: useDbList<T>(path),
  ...useCollectionWriter(path)
})
