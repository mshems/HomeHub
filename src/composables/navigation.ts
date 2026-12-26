import type { DateTime } from 'luxon'
import { onBeforeUnmount, onScopeDispose, ref, watch, type Ref } from 'vue'
import { onBeforeRouteLeave, useRouter, type RouteLocationRaw, type Router } from 'vue-router'

export const transactionsPath = (date?: DateTime) =>
  date ? `/finance/transactions?m=${date.month}&y=${date.year}` : '/finance/transactions'

/** An entry is consumed once its form was saved or its record deleted. */
export const isConsumedEntry = (state: any, fullPath: string) =>
  state?.consumed === true && state.current === fullPath

interface NavigationOptions {
  isActive?: () => boolean
  browserHistory?: Pick<History, 'state' | 'replaceState'>
}

export const createNavigation = (
  router: Router,
  { isActive = () => true, browserHistory }: NavigationOptions = {}
) => {
  let leaving = false

  const previousEntry = () => {
    const back = router.options.history.state.back
    return typeof back === 'string' && router.resolve(back).name !== 'login' ? back : undefined
  }
  const samePage = (a: RouteLocationRaw, b: RouteLocationRaw) =>
    router.resolve(a).path === router.resolve(b).path

  // Resolves with the navigation failure, if a guard kept us on the page.
  const goBack = async () => {
    leaving = true
    const failure = await new Promise((resolve) => {
      const remove = router.afterEach((_to, _from, failure) => {
        remove()
        resolve(failure)
      })
      router.back()
    })
    leaving = false
    return failure
  }

  /**
   * Leave a finished page for wherever it was opened from, or `destination` if it was opened
   * directly. `consume` stops Forward from reopening it. If the page we return to is `replacing`
   * (it describes a record that no longer exists), it is swapped for `destination`.
   */
  const exit = async (
    destination: RouteLocationRaw,
    { consume = false, replacing }: { consume?: boolean; replacing?: RouteLocationRaw } = {}
  ) => {
    if (leaving || !isActive()) return
    const previous = previousEntry()
    if (!previous) {
      await router.replace(destination)
      return
    }
    if (consume) {
      const history = browserHistory ?? window.history
      history.replaceState({ ...history.state, consumed: true }, '')
    }
    const failure = await goBack()
    if (!failure && replacing && samePage(previous, replacing)) await router.replace(destination)
  }

  /**
   * Go up to a parent page, going back instead when that is where we came from, so that its
   * scroll and filters return. A query on `target`, such as the month, is then applied.
   */
  const up = async (target: RouteLocationRaw, { replace = false } = {}) => {
    if (leaving) return
    const previous = previousEntry()
    if (previous && samePage(previous, target)) {
      const failure = await goBack()
      if (!failure && Object.keys(router.resolve(target).query).length) {
        await router.replace(target)
      }
    } else {
      await router[replace ? 'replace' : 'push'](target)
    }
  }

  /** Replace the current page, unless the user has already left it. */
  const swap = async (destination: RouteLocationRaw) => {
    if (isActive()) await router.replace(destination)
  }

  return { exit, up, swap }
}

export const useNavigation = () => {
  let active = true
  onScopeDispose(() => (active = false))
  return createNavigation(useRouter(), { isActive: () => active })
}

/** Keeps `state` with the current history entry, so Back and reload restore it. */
export const useHistoryState = <T>(key: string, state: Ref<T>) => {
  const position = window.history.state?.position
  const saved = window.history.state?.view?.[key]
  if (saved !== undefined) state.value = saved

  let timer: ReturnType<typeof setTimeout> | undefined
  const save = () => {
    clearTimeout(timer)
    timer = undefined
    // After Back or Forward, history.state already belongs to another entry.
    if (window.history.state?.position !== position) return
    window.history.replaceState(
      {
        ...window.history.state,
        view: { ...window.history.state.view, [key]: JSON.parse(JSON.stringify(state.value)) }
      },
      ''
    )
  }

  // Debounced because Safari rate limits replaceState.
  watch(
    state,
    () => {
      clearTimeout(timer)
      timer = setTimeout(save, 200)
    },
    { deep: true }
  )
  onBeforeRouteLeave(() => {
    if (timer !== undefined) save()
  })
  onBeforeUnmount(() => clearTimeout(timer))
}

/** Asks before navigation or unload discards unsaved edits. */
export const useUnsavedChanges = (isDirty: () => boolean) => {
  const router = useRouter()
  const position = window.history.state?.position
  const open = ref(false)
  let released = false
  let retry: (() => void) | undefined

  const answer = (leave: boolean) => {
    open.value = false
    if (!leave) return
    released = true
    retry?.()
  }
  /** Call once the edits are saved, before navigating away. */
  const release = () => {
    released = true
  }

  // Cancel at once and replay on Discard: holding a Back press open while the dialog shows
  // lets a second press leave history out of step with the page (seen in WebKit).
  onBeforeRouteLeave((to) => {
    if (released || !isDirty()) return true
    // Non-zero only for Back and Forward, where history.state is already the target's.
    const delta = window.history.state.position - position
    retry = delta ? () => router.go(delta) : () => router.replace(to.fullPath)
    open.value = true
    return false
  })

  const onBeforeUnload = (event: BeforeUnloadEvent) => {
    if (released || !isDirty()) return
    event.preventDefault()
    event.returnValue = ''
  }
  window.addEventListener('beforeunload', onBeforeUnload)
  onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload))

  return { open, answer, release }
}
