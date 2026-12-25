import { getUserByEmail } from './users'
import { getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { computed } from 'vue'
import { useCurrentUser } from 'vuefire'

export const useAuth = () => {
  const auth = getAuth()
  const currentFirebaseUser = useCurrentUser()
  const user = getUserByEmail(() => currentFirebaseUser.value?.email)

  const login = async (email: string, password: string) => {
    return signInWithEmailAndPassword(auth, email, password)
  }

  const logout = async () => {
    signOut(auth).catch((error) => {
      console.log(error)
    })
  }

  const authorized = computed(() => !!currentFirebaseUser.value)

  return { login, logout, auth, user, authorized }
}
