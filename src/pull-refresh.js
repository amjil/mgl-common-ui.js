const TOUCH_IGNORE_SELECTOR = 'input, textarea, [contenteditable="true"], [data-mn-ptr-ignore]'
const MOUSE_IGNORE_SELECTOR =
  'button, a, input, textarea, [contenteditable="true"], [data-mn-ptr-ignore]'

const DEFAULT_LABELS = {
  pull: "ᠲᠠᠲᠠᠵᠤ ᠰᠢᠨᠡᠴᠢᠯᠡᠬᠦ",
  release: "ᠲᠠᠯᠪᠢᠵᠤ ᠰᠢᠨᠡᠴᠢᠯᠡᠬᠦ",
  refreshing: "ᠰᠢᠨᠡᠴᠢᠯᠡᠵᠦ ᠪᠠᠢᠨ᠎ᠠ…",
}

function isElementNode(v) {
  return Boolean(v && typeof v === "object" && v.nodeType === 1)
}

function hasScrolledInnerX(target, boundary) {
  let node = isElementNode(target) ? target : null
  while (node && node !== boundary) {
    if (node.scrollWidth > node.clientWidth + 1 && node.scrollLeft > 2) {
      return true
    }
    node = node.parentElement
  }
  return false
}

/**
 * Attach vertical-lr pull-right-to-refresh behavior to a horizontal `.mn-surface` scroller.
 * @param {HTMLElement} surface
 * @param {object} options
 * @param {() => Promise<void> | void} options.onRefresh
 * @param {(err: unknown) => void} [options.onError]
 * @param {HTMLElement | null} [options.content]
 * @param {boolean | (() => boolean)} [options.enabled=true]
 * @param {number} [options.threshold=72]
 * @param {number} [options.maxPull=112]
 * @param {number} [options.holdDistance=54]
 * @param {{ pull?: string, release?: string, refreshing?: string }} [options.labels]
 * @returns {{ setEnabled(v: boolean): void, destroy(): void }}
 */
export function attachPullRightRefresh(surface, options = {}) {
  if (!surface || typeof options.onRefresh !== "function") {
    return {setEnabled() {}, destroy() {}}
  }

  const threshold = options.threshold ?? 72
  const maxPull = options.maxPull ?? 112
  const holdDistance = options.holdDistance ?? 54
  const labels = {...DEFAULT_LABELS, ...(options.labels || {})}
  const getContent = () =>
    options.content || surface.querySelector(":scope > .mn-surface-inner")

  let enabledFlag = typeof options.enabled === "boolean" ? options.enabled : true
  const isEnabled = () =>
    typeof options.enabled === "function" ? Boolean(options.enabled()) : enabledFlag

  surface.classList.add("mn-ptr-host")
  const initialContent = getContent()
  if (initialContent) initialContent.classList.add("mn-ptr-content")

  const indicator = document.createElement("div")
  indicator.className = "mn-ptr-indicator"
  indicator.setAttribute("aria-live", "polite")
  indicator.hidden = true
  indicator.innerHTML = `
    <div class="mn-ptr-pill">
      <span class="mn-ptr-spinner" aria-hidden="true"></span>
      <svg class="mn-ptr-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="9 18 15 12 9 6"></polyline>
      </svg>
      <span class="mn-ptr-label mn-text"></span>
    </div>
  `
  const labelEl = indicator.querySelector(".mn-ptr-label")
  surface.prepend(indicator)

  let destroyed = false
  let mode = "none" // "none" | "touch" | "mouse"
  let lockedAxis = "none"
  let startX = 0
  let startY = 0
  let pullDistance = 0
  let isPulling = false
  let isRefreshing = false
  let suppressClickUntil = 0

  function damp(dx) {
    if (dx <= 0) return 0
    return Math.min(maxPull, Math.round(maxPull * (1 - Math.exp(-dx / 150))))
  }

  function render() {
    if (destroyed) return
    const contentEl = getContent()
    const visible = pullDistance > 0 || isRefreshing
    const ready = pullDistance >= threshold
    const progress = isRefreshing ? 1 : Math.min(1, pullDistance / threshold)

    if (isPulling) surface.dataset.mnPtrActive = "1"
    else delete surface.dataset.mnPtrActive

    indicator.hidden = !visible
    indicator.style.width = `${pullDistance}px`
    indicator.style.opacity = visible ? String(Math.max(0.25, progress)) : "0"
    indicator.classList.toggle("is-ready", ready && !isRefreshing)
    indicator.classList.toggle("is-refreshing", isRefreshing)

    if (labelEl) {
      labelEl.textContent = isRefreshing
        ? labels.refreshing
        : ready
          ? labels.release
          : labels.pull
    }

    if (contentEl) {
      contentEl.classList.add("mn-ptr-content")
      contentEl.classList.toggle("mn-ptr-pulling", isPulling)
      contentEl.style.transform = pullDistance > 0 ? `translateX(${pullDistance}px)` : ""
    }
  }

  function resetGesture() {
    mode = "none"
    lockedAxis = "none"
    isPulling = false
    if (!isRefreshing) {
      pullDistance = 0
    }
    render()
  }

  async function finishGesture() {
    if (destroyed || mode === "none") return
    const wasDragging = pullDistance > 6
    const shouldRefresh = isPulling && pullDistance >= threshold && !isRefreshing

    mode = "none"
    lockedAxis = "none"
    isPulling = false

    if (wasDragging) {
      suppressClickUntil = Date.now() + 250
    }

    if (!shouldRefresh) {
      pullDistance = 0
      render()
      return
    }

    isRefreshing = true
    pullDistance = holdDistance
    render()
    try {
      await options.onRefresh()
    } catch (err) {
      options.onError?.(err)
    } finally {
      isRefreshing = false
      pullDistance = 0
      render()
    }
  }

  const onClickCapture = (e) => {
    if (Date.now() < suppressClickUntil) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  const onTouchStart = (e) => {
    if (destroyed || !isEnabled() || isRefreshing || e.touches.length !== 1) return
    if (surface.scrollLeft > 2) return
    const target = isElementNode(e.target) ? e.target : null
    if (target?.closest?.(TOUCH_IGNORE_SELECTOR)) return
    if (hasScrolledInnerX(target, surface)) return

    mode = "touch"
    lockedAxis = "none"
    startX = e.touches[0].clientX
    startY = e.touches[0].clientY
  }

  const onTouchMove = (e) => {
    if (destroyed || mode !== "touch" || e.touches.length !== 1) return
    const dx = e.touches[0].clientX - startX
    const dy = e.touches[0].clientY - startY

    if (lockedAxis === "none") {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
      if (dx <= 0 || Math.abs(dy) > Math.abs(dx) || surface.scrollLeft > 2) {
        mode = "none"
        return
      }
      lockedAxis = "x"
      isPulling = true
    }

    if (lockedAxis === "x") {
      if (dx <= 0) {
        pullDistance = 0
        render()
        return
      }
      if (e.cancelable) e.preventDefault()
      pullDistance = damp(dx)
      render()
    }
  }

  const onTouchEnd = () => {
    if (mode === "touch") void finishGesture()
  }

  const onMouseDown = (e) => {
    if (destroyed || !isEnabled() || isRefreshing || e.button !== 0) return
    if (surface.scrollLeft > 2) return
    const target = isElementNode(e.target) ? e.target : null
    if (target?.closest?.(MOUSE_IGNORE_SELECTOR)) return
    if (hasScrolledInnerX(target, surface)) return

    mode = "mouse"
    lockedAxis = "none"
    startX = e.clientX
    startY = e.clientY
  }

  const onMouseMove = (e) => {
    if (destroyed || mode !== "mouse") return
    if ((e.buttons & 1) === 0) {
      void finishGesture()
      return
    }
    const dx = e.clientX - startX
    const dy = e.clientY - startY

    if (lockedAxis === "none") {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
      if (dx <= 0 || Math.abs(dy) > Math.abs(dx) || surface.scrollLeft > 2) {
        mode = "none"
        return
      }
      lockedAxis = "x"
      isPulling = true
    }

    if (lockedAxis === "x") {
      if (dx <= 0) {
        pullDistance = 0
        render()
        return
      }
      pullDistance = damp(dx)
      render()
    }
  }

  const onMouseUp = () => {
    if (mode === "mouse") void finishGesture()
  }

  surface.addEventListener("click", onClickCapture, true)
  surface.addEventListener("touchstart", onTouchStart, {passive: true})
  surface.addEventListener("touchmove", onTouchMove, {passive: false})
  surface.addEventListener("touchend", onTouchEnd, {passive: true})
  surface.addEventListener("touchcancel", resetGesture, {passive: true})
  surface.addEventListener("mousedown", onMouseDown)
  window.addEventListener("mousemove", onMouseMove)
  window.addEventListener("mouseup", onMouseUp)

  return {
    setEnabled(next) {
      enabledFlag = Boolean(next)
      if (!enabledFlag) resetGesture()
    },
    destroy() {
      destroyed = true
      surface.removeEventListener("click", onClickCapture, true)
      surface.removeEventListener("touchstart", onTouchStart)
      surface.removeEventListener("touchmove", onTouchMove)
      surface.removeEventListener("touchend", onTouchEnd)
      surface.removeEventListener("touchcancel", resetGesture)
      surface.removeEventListener("mousedown", onMouseDown)
      window.removeEventListener("mousemove", onMouseMove)
      window.removeEventListener("mouseup", onMouseUp)

      const contentEl = getContent()
      if (contentEl) {
        contentEl.classList.remove("mn-ptr-content", "mn-ptr-pulling")
        contentEl.style.transform = ""
      }
      delete surface.dataset.mnPtrActive
      surface.classList.remove("mn-ptr-host")
      indicator.remove()
    },
  }
}
