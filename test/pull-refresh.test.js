import assert from "node:assert/strict"
import test from "node:test"
import {readFileSync} from "node:fs"
import {fileURLToPath} from "node:url"
import {dirname, join} from "node:path"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")

test("pull-refresh module exports attachPullRightRefresh", async () => {
  const mod = await import("../src/pull-refresh.js")
  assert.equal(typeof mod.attachPullRightRefresh, "function")
})

test("index re-exports attachPullRightRefresh", async () => {
  const mod = await import("../src/index.js")
  assert.equal(typeof mod.attachPullRightRefresh, "function")
})

test("attachPullRightRefresh returns safe noop handle on invalid args", async () => {
  const {attachPullRightRefresh} = await import("../src/pull-refresh.js")
  const api = attachPullRightRefresh(null, {})
  assert.equal(typeof api.setEnabled, "function")
  assert.equal(typeof api.destroy, "function")
  api.setEnabled(false)
  api.destroy()
})

test("stylesheet defines mn-ptr classes", () => {
  const css = readFileSync(join(root, "styles/mgl-common-ui.css"), "utf8")
  assert.match(css, /\.mn-ptr-host\b/)
  assert.match(css, /\.mn-ptr-content\b/)
  assert.match(css, /\.mn-ptr-indicator\b/)
  assert.match(css, /\.mn-ptr-pill\b/)
})
