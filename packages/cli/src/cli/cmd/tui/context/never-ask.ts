import { createEffect, createMemo, createSignal, onCleanup } from "solid-js"
import type { OpencodeClient } from "@mimo-ai/sdk/v2"
import type { Args } from "./args"
import type { Route } from "./route"
import { withTimeout } from "@/util/timeout"

type Destination = { id: string; workspaceID?: string; directory: string }
type Source = { directory?: string; client: Pick<OpencodeClient, "question" | "path"> }

export function createNeverAsk(input: {
  args: Args
  route: () => Route
  sdk: Source
  ready: () => boolean
  workspace: () => string | undefined
  changed: (enabled: boolean) => void
  failed: () => void
}) {
  const [enabled, setEnabled] = createSignal<boolean>()
  const [session, setSession] = createSignal<Destination & { client: Source["client"] }>()
  const ready = createMemo(input.ready)
  const restoring = !!(input.args.sessionID || input.args.continue || input.args.fork)
  const [starting, setStarting] = createSignal(!!input.args.neverAsk && !restoring)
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

  function finish() {
    launch = false
    setStarting(false)
  }

  createEffect(() => {
    const id = page()
    const directory = input.sdk.directory
    const route = input.route()
    if (launch && id !== (destination ?? first)) finish()
    toggle = undefined
    setEnabled(undefined)
    // A rejected worktree switch restores the old client without navigation.
    // Pause the session launch until that decision, never seed the trial client.
    if (launch && directory !== origin) {
      if (route.type === "session") return
      finish()
    }
    if (route.type === "plugin" || !ready()) return
    const client = input.sdk.client
    const verified = route.type === "session" ? session() : undefined
    if (route.type === "session" && (!verified || verified.id !== id || verified.client !== client)) return

    const workspace = verified ? verified.workspaceID : input.workspace()
    const key = JSON.stringify(workspace ? [workspace] : [null, directory])
    const api = client.question
    if (launch && selected && selected !== key) finish()
    const initial = launch && id === destination
    if (initial) {
      selected = key
      setStarting(true)
    }

    let active = true
    let confirmed: boolean | undefined
    onCleanup(() => {
      active = false
      toggle = undefined
    })

    // Keep user changes in order, including a return to the same workspace
    // before its previous write finishes. Other workspaces can proceed.
    function enqueue(action: "read" | "seed" | "toggle") {
      const next = (pending.get(key) ?? Promise.resolve()).then(async () => {
        const obsolete = () => !active && action !== "toggle"
        if (obsolete()) return
        let checked = false
        try {
          // Session lookup alone does not prove ownership. A session without
          // a workspace must belong to this server-resolved directory.
          if (verified && !workspace && verified.directory !== directory) {
            const path = await withTimeout(client.path.get(), 15000)
            if (!path.data?.directory || path.data.directory !== verified.directory) throw new Error("Foreign session")
            if (obsolete()) return
          }
          checked = true
          if (action === "read" || (action === "toggle" && confirmed === undefined)) {
            const reply = await withTimeout(api.neverAsk({ workspace }), 15000)
            if (reply.error !== undefined || typeof reply.data !== "boolean") throw new Error("Invalid never-ask state")
            confirmed = reply.data
          }
          if (action !== "read") {
            const value = action === "seed" || !confirmed
            if (action === "seed") written = true
            // Worker RPC cannot cancel a POST. Warn if it stalls but keep the
            // actual write in the queue so it cannot land after a later opt-out.
            const timer = setTimeout(() => {
              if (!active) return
              setEnabled(undefined)
              setStarting(false)
              input.failed()
            }, 15000)
            const reply = await api.setNeverAsk({ workspace, enabled: value }).finally(() => clearTimeout(timer))
            if (reply.error !== undefined || reply.data !== value) throw new Error("Unconfirmed never-ask update")
            confirmed = value
          }
          if (!active) return
          setEnabled(confirmed)
          if (action === "toggle" && confirmed !== undefined) input.changed(confirmed)
        } catch {
          confirmed = undefined
          if (!active) return
          setEnabled(undefined)
          if (initial || action !== "read") input.failed()
        } finally {
          if (initial && active && launch && pending.get(key) === next) {
            finish()
            if (checked && verified) input.args.onNeverAskSettled?.(verified.id)
          }
        }
      })
      pending.set(key, next)
      return next.finally(() => {
        if (pending.get(key) === next) pending.delete(key)
      })
    }

    toggle = () => enqueue("toggle")
    void enqueue(initial && !written ? "seed" : "read")
  })

  return {
    current: enabled,
    starting,
    launch(sessionID: string) {
      if (!launch) return
      destination = sessionID
      setStarting(true)
    },
    verified(value?: Destination, client?: Source["client"]) {
      setSession(value && client ? { ...value, client } : undefined)
    },
    toggle() {
      if (!toggle) return input.failed()
      return toggle()
    },
  }
}
