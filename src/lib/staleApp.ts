import type { Router } from 'vue-router'

const RELOADED = 'monolith:reloaded'
const RETRY_AFTER = 10_000

/**
 * Browsers remember for a year that a file was missing, even if undoing a deploy brings it back.
 * This asks for the missing files again, and tells whether any is back.
 */
const recoverFiles = async ({ document, fetch }: Window & typeof globalThis) => {
  const links = document.querySelectorAll<HTMLLinkElement>(
    'link[rel="modulepreload"], link[rel="stylesheet"]'
  )
  const recovered = await Promise.all(
    Array.from(links, async ({ href }) => {
      if ((await fetch(href)).ok) return false
      return (await fetch(href, { cache: 'reload' })).ok
    })
  )
  return recovered.includes(true)
}

/**
 * Reloads the app when a page's files cannot be loaded, which happens in tabs left open since
 * before a deploy, as each deploy replaces them.
 */
export const reloadWhenStale = (router: Router, browser = window) => {
  let failure: unknown
  browser.addEventListener('vite:preloadError', (event) => {
    failure = (event as Event & { payload: unknown }).payload
  })

  router.onError(async (error, to) => {
    if (error !== failure) return
    let recovered: boolean
    try {
      recovered = await recoverFiles(browser)
    } catch {
      // Without a connection, reloading would lose the page that is still open.
      return
    }
    // A second failure so soon after reloading is not due to a stale tab.
    const last = Number(browser.sessionStorage.getItem(RELOADED))
    if (!recovered && Date.now() - last < RETRY_AFTER) return
    browser.sessionStorage.setItem(RELOADED, String(Date.now()))
    browser.location.assign(to.fullPath)
  })
}
