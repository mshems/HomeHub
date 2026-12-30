// Offline stand-in for the parts of `firebase/auth` that the app uses.
import { PREVIEW_PASSWORD, previewUsers } from './seed'
import { load, save } from './storage'
import { ref } from 'vue'

type PreviewUser = { email: string }

const stored = load<{ user: PreviewUser | null }>('session')

// Signed in as the first sample user until you log out.
export const currentUser = ref<PreviewUser | null>(
  stored ? stored.user : { email: previewUsers.alex.email }
)

const setUser = (user: PreviewUser | null) => {
  currentUser.value = user
  save('session', { user })
}

export const getAuth = () => ({
  get currentUser() {
    return currentUser.value
  }
})

// Where Firebase keeps the session; the preview has its own storage.
export const indexedDBLocalPersistence = {}
export const browserLocalPersistence = {}
export const browserSessionPersistence = {}

const authError = (code: string) => Object.assign(new Error(code), { code })

export const signInWithEmailAndPassword = async (
  _auth: unknown,
  email: string,
  password: string
) => {
  const known = Object.values(previewUsers).some((user) => user.email === email)
  // Like Firebase, without telling which of the two is wrong.
  if (!known || password !== PREVIEW_PASSWORD) throw authError('auth/invalid-credential')
  setUser({ email })
  return { user: { email } }
}

export const signOut = async (_auth: unknown) => setUser(null)

console.info(
  `Monolith offline preview: sample data only. Log in as ${previewUsers.alex.email} / ${PREVIEW_PASSWORD}; add ?reset to the URL to start over.`
)
