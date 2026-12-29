import { useDbList, useDbRecord } from './rtdb'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'

import type { IUser } from '@/lib/models'

const USERS = 'data/users'

export const useUsersList = () => useDbList<IUser>(USERS)

export const useUser = (id: MaybeRefOrGetter<string | undefined>) => useDbRecord<IUser>(USERS, id)

export const useUserByEmail = (email: MaybeRefOrGetter<string | null | undefined>) => {
  const users = useDbList<IUser>(() => (toValue(email) ? USERS : undefined))
  return computed(() => {
    const userEmail = toValue(email)
    return userEmail ? users.value.find((user) => user.email === userEmail) : undefined
  })
}
