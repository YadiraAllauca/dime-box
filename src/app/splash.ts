/** How long the launch splash stays up, counted from page load, so the name has time to appear. */
const MIN_VISIBLE_MS = 1200
const FADE_MS = 250

/** Fade out and remove the launch splash from `index.html`. It is only displayed in the installed app. */
export function dismissSplash(): void {
  const splash = document.getElementById('splash')
  if (!splash) return
  if (getComputedStyle(splash).display === 'none') {
    splash.remove()
    return
  }
  setTimeout(() => {
    splash.classList.add('done')
    setTimeout(() => splash.remove(), FADE_MS + 50)
  }, Math.max(0, MIN_VISIBLE_MS - performance.now()))
}
