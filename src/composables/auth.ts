import { useUserByEmail } from './users'
import { signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { computed } from 'vue'
import { useCurrentUser, useFirebaseAuth } from 'vuefire'

export const useAuth = () => {
  // Only missing when rendering on a server.
  const auth = useFirebaseAuth()!
  const currentFirebaseUser = useCurrentUser()
  const user = useUserByEmail(() => currentFirebaseUser.value?.email)

  const login = async (email: string, password: string) => {
    return signInWithEmailAndPassword(auth, email, password)
  }

  const logout = async () => {
    signOut(auth).catch((error) => {
      console.log(error)
    })
  }

  const authorized = computed(() => !!currentFirebaseUser.value)
  // Until the saved session has been checked, the user is undefined rather than null.
  const pending = computed(() => currentFirebaseUser.value === undefined)
  const signedOut = computed(() => currentFirebaseUser.value === null)

  return { login, logout, auth, user, authorized, pending, signedOut }
}
