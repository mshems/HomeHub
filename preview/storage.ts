// Keeps preview edits across reloads. Outside a browser, everything stays in memory.
const PREFIX = 'homehub-preview:'
const storage = globalThis.localStorage

// Opening any page with `?reset` restores the sample data and signs back in.
if (globalThis.location) {
  const url = new URL(location.href)
  if (url.searchParams.has('reset')) {
    for (const key of ['data', 'session']) storage.removeItem(PREFIX + key)
    url.searchParams.delete('reset')
    history.replaceState(history.state, '', url)
  }
}

export const load = <T>(key: string): T | undefined => {
  const value = storage?.getItem(PREFIX + key)
  return value ? (JSON.parse(value) as T) : undefined
}

export const save = (key: string, value: unknown) => {
  storage?.setItem(PREFIX + key, JSON.stringify(value))
}
