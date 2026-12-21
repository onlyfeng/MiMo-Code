import { createEffect, createMemo, createSignal, onCleanup, untrack } from "solid-js"
import type { OpencodeClient } from "@mimo-ai/sdk/v2"
import type { Args, SessionTarget } from "./args"
import type { Route } from "./route"
import { withTimeout } from "@/util/timeout"

type Source = { directory?: string; client: Pick<OpencodeClient, "question" | "path"> }
const timeout = 15_000
type Startup = "idle" | "pending" | "failed" | "confirmed"

export function createNeverAsk(input: {
  args: Args
  route: () => Route
  sdk: Source
  ready: () => boolean
  workspace: () => string | undefined
  changed: (enabled: boolean) => void
  failed: (reason?: "retry" | "stalled") => void
}) {
  const [enabled, setEnabled] = createSignal<boolean>()
  const [session, setSession] = createSignal<SessionTarget & { client: Source["client"] }>()
  const ready = createMemo(input.ready)
  const restoring = !!(input.args.sessionID || input.args.continue || input.args.fork)
  const [startup, setStartup] = createSignal<Startup>(input.args.neverAsk && !restoring ? "pending" : "idle")
  const pending = new Map<string, Promise<void>>()
  let toggle: (() => Promise<void>) | undefined

  // A restore may briefly show home or the placeholder used by --continue.
  // Only the session chosen by launch navigation may inherit the flag.
  function page() {
    const route = input.route()
    return route.type === "session" ? route.sessionID : route.type
  }
  const first = page()
  const origin = input.sdk.directory
  let launch = !!input.args.neverAsk
  let destination = restoring ? undefined : first
  let selected: string | undefined
  let written = false
  let expires = 0
  let requested = true

  function finish(result: "idle" | "confirmed" = "idle") {
    launch = false
    setStartup(result)
  }

  createEffect(() => {
    const id = page()
    const directory = input.sdk.directory
    const route = input.route()
    if (id !== (destination ?? first)) finish()
    toggle = undefined
    setEnabled(undefined)
    // A rejected worktree switch restores the old client without navigation.
    // Pause the session launch until that decision, never seed the trial client.
    if (directory !== origin) {
      if (launch && route.type === "session") return
      finish()
    }
    if (route.type === "plugin" || !ready()) return
    const client = input.sdk.client
    const verified = route.type === "session" ? session() : undefined
    if (route.type === "session" && (!verified || verified.id !== id || verified.client !== client)) return

    const workspace = verified ? verified.workspaceID : input.workspace()
    const key = JSON.stringify(workspace ? [workspace] : [null, directory])
    const api = client.question
    // Writes use the workspace router. A launch also belongs to the exact
    // checked directory, even if a workspace keeps its ID while moving.
    const targetKey = JSON.stringify([id, verified?.directory ?? directory, workspace])
    if (selected && selected !== targetKey) finish()
    const initial = launch && id === destination
    if (initial) selected = targetKey

    let active = true
    let confirmed: boolean | undefined
    let retry: Promise<void> | undefined
    onCleanup(() => {
      active = false
      toggle = undefined
    })

    // Keep user changes in order, including a return to the same workspace
    // before its previous write finishes. Other workspaces can proceed.
    function enqueue(action: "read" | "seed" | "toggle" | "retry") {
      // A lost reply may conceal a successful write. Retry the user's last
      // choice, including an explicit opt-out, without inverting server state.
      const preparing = initial && launch
      if (preparing && action === "toggle") requested = !requested
      const target = preparing ? requested : undefined
      // Rechecking a request through a replacement SDK must not restart its
      // timer or let a late write become a successful startup read.
      if (preparing && action !== "read") expires = performance.now() + timeout
      if (preparing) setStartup("pending")
      let expired = false
      function latest() {
        return active && (!preparing || (!expired && pending.get(key) === next))
      }
      function fail(reason: "retry" | "stalled") {
        if (!latest()) return
        expired = preparing && reason === "stalled"
        setEnabled(undefined)
        if (preparing) setStartup("failed")
        if (preparing || action !== "read") input.failed(preparing ? reason : undefined)
      }
      const next: Promise<void> = (pending.get(key) ?? Promise.resolve()).then(async () => {
        const obsolete = () => (!active || expired) && (action === "seed" || action === "read")
        if (obsolete()) return
        try {
          // Session lookup alone does not prove ownership. A session without
          // a workspace must belong to this server-resolved directory.
          if (verified && !workspace && verified.directory !== directory) {
            const path = await withTimeout(client.path.get(), timeout)
            if (!path.data?.directory || path.data.directory !== verified.directory) throw new Error("Foreign session")
            if (obsolete()) return
          }
          if (action === "read" || (action === "toggle" && !preparing && confirmed == null)) {
            const reply = await withTimeout(api.neverAsk({ workspace }), timeout)
            if (reply.error != null || typeof reply.data !== "boolean") throw new Error("Invalid never-ask state")
            confirmed = reply.data
          }
          if (action !== "read") {
            const value = target ?? !confirmed
            if (preparing) written = true
            const timer = preparing ? undefined : setTimeout(() => fail("stalled"), timeout)
            const reply = await api.setNeverAsk({ workspace, enabled: value }).finally(() => clearTimeout(timer))
            if (reply.error != null || reply.data !== value) throw new Error("Unconfirmed never-ask update")
            confirmed = value
          }
          if (preparing && confirmed !== target) throw new Error("Unexpected never-ask state")
        } catch {
          confirmed = undefined
          return fail("retry")
        }
        if (!latest()) return
        if (preparing && performance.now() >= expires) return fail("retry")
        setEnabled(confirmed)
        if ((action === "toggle" || action === "retry") && confirmed != null) input.changed(confirmed)
        if (preparing && launch && latest()) {
          finish("confirmed")
          if (verified && confirmed != null) {
            const { id, directory, workspaceID } = verified
            input.args.onNeverAskConfirmed?.({ id, directory, workspaceID }, confirmed)
          }
        }
      })
      pending.set(key, next)
      const done = next.finally(() => {
        if (pending.get(key) !== next) return
        pending.delete(key)
        if (active && expired) input.failed("retry")
      })
      if (!preparing) return done
      // The worker cannot cancel a POST. Bound the UI wait, including time
      // behind an earlier write, but keep the real request in the queue.
      return withTimeout(done, Math.max(0, expires - performance.now())).catch(() => fail("stalled"))
    }

    toggle = () => {
      if (retry) return retry
      if (!initial || startup() !== "failed") return enqueue("toggle")
      if (pending.has(key)) {
        input.failed("stalled")
        return Promise.resolve()
      }
      retry = enqueue("retry").finally(() => {
        retry = undefined
      })
      return retry
    }
    if (initial && untrack(startup) === "failed") return
    void enqueue(initial && !written ? "seed" : "read")
  })

  return {
    current: enabled,
    starting: () => startup() === "pending",
    failed: () => startup() === "failed",
    canAutoSubmit: () => !input.args.neverAsk || (startup() === "confirmed" && enabled() != null),
    launch(sessionID: string) {
      if (!launch) return
      destination = sessionID
      setStartup("pending")
    },
    verified(value?: SessionTarget, client?: Source["client"]) {
      setSession(value && client ? { ...value, client } : undefined)
    },
    toggle() {
      if (!toggle) return input.failed()
      return toggle()
    },
  }
}
