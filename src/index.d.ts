export interface MnInstallOptions {
  selector?: string
  wheel?: boolean
  keyboard?: boolean
  drag?: boolean
  historySwipe?: boolean
}

export interface MnSurfaceOptions {
  wheel?: boolean
  keyboard?: boolean
  drag?: boolean
}

export interface MnSelectApi {
  destroy(): void
  sync(): void
  open(): void
  close(): void
}

export interface MnPullRefreshLabels {
  pull?: string
  release?: string
  refreshing?: string
}

export interface MnPullRefreshOptions {
  onRefresh: () => Promise<void> | void
  onError?: (err: unknown) => void
  content?: HTMLElement | null
  enabled?: boolean | (() => boolean)
  threshold?: number
  maxPull?: number
  holdDistance?: number
  labels?: MnPullRefreshLabels
}

export interface MnPullRefreshApi {
  setEnabled(enabled: boolean): void
  destroy(): void
}

export function install(options?: MnInstallOptions): () => void
export function bindSurface(el: HTMLElement | null, options?: MnSurfaceOptions): () => void
export function bindDrag(el: HTMLElement | null): () => void
export function portal(node: HTMLElement, options?: {className?: string}): () => void
export function wrapEmoji(text: string): string
export function containsEmoji(text: string): boolean
export function isEmojiText(text: string): boolean
export function emojiHtml(text: string): string
export function escapeHtml(text: string): string
export function initVisualViewport(): void
export function enhanceSelect(
  select: HTMLSelectElement,
  options?: {portal?: boolean},
): MnSelectApi
export class MnSelect extends HTMLElement {
  value: string
  name: string
  refresh(): void
}
export function defineMnSelect(tag?: string): void
export function attachPullRightRefresh(
  surface: HTMLElement,
  options: MnPullRefreshOptions,
): MnPullRefreshApi
