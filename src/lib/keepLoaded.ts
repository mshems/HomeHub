/**
 * Holds subscriptions open for a while after their last use. Firebase forgets what it has loaded
 * once nothing listens to it, so going back to a list would otherwise download it again.
 */
export const createKeeper = (duration: number) => {
  const held = new Map<string, () => void>()
  return (key: string, subscribe: () => () => void) => {
    // Subscribed again before the earlier hold ends, so that there is no gap between them.
    const unsubscribe = subscribe()
    held.get(key)?.()
    const release = () => {
      clearTimeout(timer)
      held.delete(key)
      unsubscribe()
    }
    const timer = setTimeout(release, duration)
    held.set(key, release)
  }
}
