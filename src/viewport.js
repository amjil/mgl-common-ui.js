/**
 * Keep `--mn-vh` / `--mn-vv-top` in sync with the visual viewport and mark
 * `html[data-mn-kb="open"]` while a system keyboard reduces the viewport height.
 */

const MAX_TRACKED_SCALE = 1.01
const REVEAL_DELAY_MS = 60
const KB_HEIGHT_DELTA_PX = 120

function isEditable(el) {
  if (!el || el === document.body || el === document.documentElement) return false
  return el.isContentEditable || el.tagName === "INPUT" || el.tagName === "TEXTAREA"
}

let revealTimer = null
let focusTimers = []
let blurTimer = null

function clearFocusTimers() {
  for (const id of focusTimers) clearTimeout(id)
  focusTimers = []
}

function revealActiveInput() {
  const active = document.activeElement
  if (!isEditable(active)) return
  clearTimeout(revealTimer)
  revealTimer = setTimeout(() => {
    active.scrollIntoView({behavior: "smooth", block: "nearest", inline: "nearest"})
  }, REVEAL_DELAY_MS)
}

let installed = false

export function initVisualViewport() {
  const vv = window.visualViewport
  if (!vv || installed) return
  installed = true

  const root = document.documentElement
  let lastWidth = vv.width
  let maxHeight = Math.max(window.innerHeight, vv.height)

  const update = () => {
    if (vv.scale > MAX_TRACKED_SCALE) {
      root.style.removeProperty("--mn-vh")
      root.style.removeProperty("--mn-vv-top")
      root.removeAttribute("data-mn-kb")
      return
    }

    // Reset baseline height when orientation or window width changes significantly
    if (Math.abs(vv.width - lastWidth) > 80) {
      lastWidth = vv.width
      maxHeight = Math.max(window.innerHeight, vv.height)
    }

    const activeEditable = isEditable(document.activeElement)
    if (!activeEditable || vv.height > maxHeight) {
      maxHeight = Math.max(window.innerHeight, vv.height)
    }

    const kbOpen = activeEditable && maxHeight - vv.height > KB_HEIGHT_DELTA_PX

    root.style.setProperty("--mn-vh", `${vv.height}px`)
    root.style.setProperty("--mn-vv-top", `${Math.max(0, Math.round(vv.offsetTop))}px`)
    if (kbOpen) root.setAttribute("data-mn-kb", "open")
    else root.removeAttribute("data-mn-kb")

    if (!kbOpen && (window.scrollY !== 0 || window.scrollX !== 0)) {
      window.scrollTo(0, 0)
    }

    if (activeEditable) revealActiveInput()
  }

  const onFocusIn = (event) => {
    if (!isEditable(event.target)) return
    clearTimeout(blurTimer)
    clearFocusTimers()
    update()
    // Re-sync after keyboard slide-in and password autofill bar animation
    focusTimers.push(setTimeout(update, 180), setTimeout(update, 380))
  }

  const onFocusOut = () => {
    clearTimeout(blurTimer)
    blurTimer = setTimeout(() => {
      clearFocusTimers()
      update()
    }, 100)
  }

  vv.addEventListener("resize", update)
  vv.addEventListener("scroll", update)
  document.addEventListener("focusin", onFocusIn)
  document.addEventListener("focusout", onFocusOut)
  update()
}
