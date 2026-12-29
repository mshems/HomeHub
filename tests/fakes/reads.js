// Stands in for both `firebase/database` and `vuefire`, noting which lists are read.
import { ref as vueRef, toValue, watchEffect } from 'vue'

export const reads = []

export const ref = (_db, path = '') => ({ path })
export const orderByKey = () => ({ by: 'key' })
export const orderByChild = (by) => ({ by })
export const startAt = (from) => ({ from })
export const endAt = (to) => ({ to })
export const query = (reference, ...constraints) => Object.assign({}, reference, ...constraints)
export const set = async () => {}
export const push = ref
export const remove = set
export const update = set
export const onValue = () => () => {}

export const useDatabase = () => ({})
export const useFirebaseAuth = () => ({})
export const useCurrentUser = () => vueRef(null)
export const useDatabaseObject = () => vueRef()
export const useDatabaseList = (source) => {
  watchEffect(() => {
    const current = toValue(source)
    if (current) reads.push(current)
  })
  return Object.assign(vueRef([]), { pending: vueRef(false), error: vueRef() })
}
