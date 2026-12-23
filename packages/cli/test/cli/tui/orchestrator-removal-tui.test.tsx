/** @jsxImportSource @opentui/solid */
import { describe, expect, spyOn, test } from "bun:test"
import { testRender, type JSX } from "@opentui/solid"
import { Effect } from "effect"
import { onMount } from "solid-js"
import { Agent } from "../../../src/agent/agent"
import { Instance } from "../../../src/project/instance"
import { App } from "../../../src/cli/cmd/tui/app"
import { UserMessageView, sessionViewContext } from "../../../src/cli/cmd/tui/routes/session/index"
import { ArgsProvider, type Args } from "../../../src/cli/cmd/tui/context/args"
import { ExitProvider } from "../../../src/cli/cmd/tui/context/exit"
import { KVProvider } from "../../../src/cli/cmd/tui/context/kv"
import { LanguageProvider } from "../../../src/cli/cmd/tui/context/language"
import { LocalProvider, useLocal } from "../../../src/cli/cmd/tui/context/local"
import { ProjectProvider } from "../../../src/cli/cmd/tui/context/project"
import { RouteProvider, useRoute } from "../../../src/cli/cmd/tui/context/route"
import { SDKProvider, useSDK } from "../../../src/cli/cmd/tui/context/sdk"
import { SyncProvider, useSync } from "../../../src/cli/cmd/tui/context/sync"
import { ThemeProvider } from "../../../src/cli/cmd/tui/context/theme"
import { TuiConfigProvider } from "../../../src/cli/cmd/tui/context/tui-config"
import { ToastProvider, useToast } from "../../../src/cli/cmd/tui/ui/toast"
import { DialogProvider } from "../../../src/cli/cmd/tui/ui/dialog"
import { CommandProvider, useCommandDialog } from "../../../src/cli/cmd/tui/component/dialog-command"
import * as Clipboard from "../../../src/cli/cmd/tui/util/clipboard"
import { FrecencyProvider } from "../../../src/cli/cmd/tui/component/prompt/frecency"
import { PromptHistoryProvider } from "../../../src/cli/cmd/tui/component/prompt/history"
import { PromptRefProvider, usePromptRef } from "../../../src/cli/cmd/tui/context/prompt"
import { KeybindProvider } from "../../../src/cli/cmd/tui/context/keybind"
import { PromptStashProvider } from "../../../src/cli/cmd/tui/component/prompt/stash"
import { buildTipKeys } from "../../../src/cli/cmd/tui/feature-plugins/home/tips-view"
import { TuiPluginRuntime } from "../../../src/cli/cmd/tui/plugin"
import { setupSlots } from "../../../src/cli/cmd/tui/plugin/slots"
import { renderActorNotification } from "../../../src/inbox/render"
import type { Part, UserMessage as UserMessageT } from "@mimo-ai/sdk/v2"
import type { ThinkingMode } from "../../../src/cli/cmd/tui/context/thinking"

// C6 Path A: production App / UserMessageView. -s is NOT pre-routed; App must
// navigate. Mode switch goes through local.agent.move. History + submit hit the
// production prompt/SDK path.

const DIR = "/tmp/tui-orch-removal"
const HIST = "HIST_MARKER_LOGIN_PAGE"
const SUBMIT = "FOLLOWUP_MARKER_SUBMIT"

async function wait(fn: () => boolean | Promise<boolean>, timeout = 8000) {
  const start = Date.now()
  while (!(await fn())) {
    if (Date.now() - start > timeout) throw new Error("timed out waiting for condition")
    await Bun.sleep(5)
  }
}

function sessionRow(id: string, directory: string, updated: number) {
  return {
    id,
    projectID: "p",
    directory,
    title: "t",
    version: "test",
    parentID: undefined,
    time: { created: updated, updated },
  }
}

const AGENTS = [
  { name: "build", mode: "primary", hidden: false, permission: [], options: {}, color: "#fff" },
  { name: "plan", mode: "primary", hidden: false, permission: [], options: {}, color: "#fff" },
  { name: "orchestrator", mode: "primary", hidden: false, permission: [], options: {}, color: "#fff" },
]

const PROVIDERS = [
  {
    id: "test",
    name: "Test",
    source: "config",
    env: [],
    options: { apiKey: "k", baseURL: "http://127.0.0.1:0" },
    models: {
      "test-model": {
        id: "test-model",
        providerID: "test",
        name: "Test Model",
        release_date: "2025-01-01",
        attachment: false,
        reasoning: false,
        temperature: false,
        tool_call: true,
        limit: { context: 100000, output: 10000 },
        cost: { input: 0, output: 0 },
        options: {},
      },
    },
  },
]

function historyMessage(id: string, sessionID: string) {
  return {
    info: {
      id,
      sessionID,
      role: "user",
      agent: "build",
      model: { providerID: "test", modelID: "test-model" },
      time: { created: 1 },
    },
    parts: [{ id: "prt_1", type: "text", text: HIST, synthetic: false }],
  }
}

function requestDirectory(request: Request) {
  // Real SDK client (packages/sdk/src/v2/client.ts): GET/HEAD rewrite the
  // directory into the query string; every other method keeps it on the
  // x-mimocode-directory header, URI-encoded. Reading only the query therefore
  // misses every POST.
  const url = new URL(request.url)
  if (request.method === "GET" || request.method === "HEAD") return url.searchParams.get("directory") ?? undefined
  const header = request.headers.get("x-mimocode-directory")
  if (header == null) return undefined
  return decodeURIComponent(header)
}

function createFetch(input: {
  sessions?: Record<string, string[]>
  includeOrchestrator?: boolean
  respond?: (url: URL, req: Request) => Response | undefined | Promise<Response | undefined>
} = {}) {
  const sessions = input.sessions ?? {}
  const posts: { method: string; path: string; body?: unknown; directory?: string }[] = []
  const gets: { path: string; search: string; directory?: string }[] = []
  const agents = input.includeOrchestrator === false ? AGENTS.filter((a) => a.name !== "orchestrator") : AGENTS
  const fetcher = (async (request: Request) => {
    const url = new URL(request.url)
    const directory = requestDirectory(request)
    gets.push({ path: url.pathname, search: url.search, directory })
    if (request.method !== "GET") {
      let body: unknown
      try {
        body = await request.clone().json()
      } catch {}
      posts.push({ method: request.method, path: url.pathname, body, directory })
    }
    const ok = (body: unknown) =>
      new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } })
    const response = await input.respond?.(url, request)
    if (response) return response
    if (url.pathname === "/path")
      return ok({ home: "/home", state: "/state", config: "/config", worktree: "", directory: DIR })
    if (url.pathname === "/project/current") return ok({ id: "p" })
    if (url.pathname === "/config/providers") return ok({ providers: PROVIDERS, default: {} })
    if (url.pathname === "/provider") return ok({ all: PROVIDERS, default: {}, connected: [], authenticated: [] })
    if (url.pathname === "/vcs") return ok({ branch: "main" })
    if (url.pathname === "/agent") return ok(agents)
    if (url.pathname === "/question/never-ask") return ok(false)
    if (url.pathname === "/skill") return ok([])
    if (url.pathname === "/command")
      return ok([{ name: "delegate", model: "test/model", subtask: true, template: "test", hints: [] }])
    if (url.pathname === "/experimental/workspace" || url.pathname === "/experimental/workspace/status") return ok([])
    if (url.pathname === "/session" && request.method === "POST") {
      const id = `ses_created_${Date.now()}`
      sessions[DIR] = [...(sessions[DIR] ?? []), id]
      return ok(sessionRow(id, DIR, Date.now()))
    }
    if (url.pathname === "/session") return ok((sessions[DIR] ?? []).map((id, i) => sessionRow(id, DIR, 100 + i)))
    // GET /session/:id
    const sessionGet = url.pathname.match(/^\/session\/([^/]+)$/)
    if (sessionGet && request.method === "GET") {
      const id = sessionGet[1]
      return ok(sessionRow(id, DIR, 100))
    }
    // GET /session/:id/message — production history, keyed to the requested session
    const msgList = url.pathname.match(/^\/session\/([^/]+)\/message$/)
    if (msgList && request.method === "GET") {
      return ok([historyMessage("msg_hist", msgList[1])])
    }
    // POST /session/:id/message — production promptAsync submit
    if (/^\/session\/[^/]+\/message$/.test(url.pathname) && request.method === "POST") {
      return ok({ info: { id: "msg_new", role: "user" }, parts: [] })
    }
    if (url.pathname.match(/^\/session\/[^/]+\/(todo|diff|actors|task|children|recovery)$/)) return ok([])
    return ok({})
  }) as typeof fetch
  return { fetch: fetcher, posts, gets, sessions }
}

function createEvents() {
  let fn: ((event: never) => void) | undefined
  return {
    subscribe: async (handler: (event: never) => void) => {
      fn = handler
      return () => {
        if (fn === handler) fn = undefined
      }
    },
  } as never
}

const tuiConfig = { theme: "mimocode", keybind: {} } as never

function Providers(props: {
  args?: Args
  http: ReturnType<typeof createFetch>
  children: JSX.Element
}) {
  // Continue and fork wait for a destination. Plain -s still uses App's onMount.
  const initialRoute =
    props.args?.continue || props.args?.fork ? { type: "session" as const, sessionID: "dummy" } : undefined
  return (
    <ArgsProvider {...(props.args ?? {})}>
      <ExitProvider onBeforeExit={async () => {}} onExit={async () => {}}>
        <KVProvider>
          <LanguageProvider>
            <ToastProvider>
              <RouteProvider initialRoute={initialRoute}>
                <TuiConfigProvider config={tuiConfig}>
                  <SDKProvider url="http://test" directory={DIR} fetch={props.http.fetch} events={createEvents()}>
                    <ProjectProvider>
                      <SyncProvider>
                        <ThemeProvider mode="dark">
                          <LocalProvider>
                            <KeybindProvider>
                              <PromptStashProvider>
                                <DialogProvider>
                                  <CommandProvider>
                                    <FrecencyProvider>
                                      <PromptHistoryProvider>
                                        <PromptRefProvider>{props.children}</PromptRefProvider>
                                      </PromptHistoryProvider>
                                    </FrecencyProvider>
                                  </CommandProvider>
                                </DialogProvider>
                              </PromptStashProvider>
                            </KeybindProvider>
                          </LocalProvider>
                        </ThemeProvider>
                      </SyncProvider>
                    </ProjectProvider>
                  </SDKProvider>
                </TuiConfigProvider>
              </RouteProvider>
            </ToastProvider>
          </LanguageProvider>
        </KVProvider>
      </ExitProvider>
    </ArgsProvider>
  )
}

type AppCtx = {
  command: ReturnType<typeof useCommandDialog>
  toast: ReturnType<typeof useToast>
  route: ReturnType<typeof useRoute>
  sync: ReturnType<typeof useSync>
  local: ReturnType<typeof useLocal>
  promptRef: ReturnType<typeof usePromptRef>
  sdk: ReturnType<typeof useSDK>
}

async function mountApp(http: ReturnType<typeof createFetch>, args: Args & { failMount?: boolean }) {
  // App.ready() flips only after TuiPluginRuntime.init settles. Stub the heavy
  // plugin load but still run setupSlots — without it Slot stays `empty` and
  // drops children, so production Prompt (and PromptRef) never mounts.
  // C7: restore the spy on mount failure here (callers never receive `restore`)
  // and again in every teardown, independent of renderer.destroy().
  const initSpy = spyOn(TuiPluginRuntime, "init").mockImplementation(async (input) => {
    setupSlots(input.api)
  })
  const restore = () => {
    initSpy.mockRestore()
  }
  let ctx!: AppCtx
  let done!: () => void
  const ready = new Promise<void>((resolve) => {
    done = resolve
  })
  function Probe() {
    const toast = useToast()
    const route = useRoute()
    const sync = useSync()
    const local = useLocal()
    const promptRef = usePromptRef()
    const sdk = useSDK()
    const command = useCommandDialog()
    onMount(() => {
      ctx = { route, sync, local, promptRef, sdk, toast, command }
      done()
    })
    return <App />
  }
  try {
    // C7 regression seam: same catch path as a failed testRender/ready, entered
    // after the spy is live. Solid render throws hang testRender rather than
    // rejecting, so force the failure inside this try instead.
    if (args.failMount) throw new Error("forced mount failure")
    const app = await testRender(() => (
      <Providers http={http} args={args}>
        <Probe />
      </Providers>
    ))
    await ready
    return {
      app,
      ...ctx,
      http,
      restore,
    }
  } catch (error) {
    restore()
    throw error
  }
}

async function mountUserMessage(parts: Part[]) {
  const message = {
    id: "msg_1",
    role: "user",
    sessionID: "ses_x",
    agent: "build",
    model: { providerID: "test", modelID: "test-model" },
    time: { created: 1 },
  } as unknown as UserMessageT
  const viewCtx = {
    width: 80,
    sessionID: "ses_x",
    conceal: () => false,
    thinkingMode: () => "hide" as ThinkingMode,
    showThinking: () => false,
    showTimestamps: () => false,
    showDetails: () => false,
    showGenericToolOutput: () => false,
    diffWrapMode: () => "none" as const,
    providers: () => new Map(),
    sync: { data: { message: {} } } as never,
    tui: { ready: true } as never,
  }
  let done!: () => void
  const ready = new Promise<void>((resolve) => {
    done = resolve
  })
  function Probe() {
    onMount(done)
    return (
      <sessionViewContext.Provider value={viewCtx}>
        <UserMessageView message={message} parts={parts} onMouseUp={() => {}} index={0} />
      </sessionViewContext.Provider>
    )
  }
  const http = createFetch()
  const app = await testRender(() => (
    <Providers http={http}>
      <Probe />
    </Providers>
  ))
  await ready
  return app
}

describe("orchestrator removal TUI receipt (production paths)", () => {
  test("session renders assistant citations without exposing internal IDs during streaming or replay", async () => {
    const sessionID = "ses_citations"
    const id = "msg_reply"
    const marker = "\uE200cite\uE202turn42view2\uE202turn42view3\uE201"
    const reply = {
      info: {
        id, sessionID, role: "assistant", parentID: "msg_hist", agent: "build", mode: "build",
        providerID: "test", modelID: "test-model", variant: "max", time: { created: 2 },
        tokens: { input: 1, output: 1, reasoning: 0, cache: { read: 0, write: 0 } }, cost: 0,
      },
      parts: [{ id: "prt_reply", messageID: id, sessionID, type: "text", text: `First.${marker} Next.`, time: { start: 2 } }],
    }
    const http = createFetch({
      sessions: { [DIR]: [sessionID] },
      respond: (url) => {
        if (url.pathname === `/session/${sessionID}/checkpoint-coverage`) return Response.json([])
        if (url.pathname === `/session/${sessionID}/message`) return Response.json([historyMessage("msg_hist", sessionID), reply])
        return undefined
      },
    })
    const h = await mountApp(http, { sessionID })
    try {
      const start = reply.parts[0].text
      const frames = [
        { label: "First.", text: start },
        { label: "During.", text: `${start} During.${marker.slice(0, -3)}` },
        { label: "Done.", text: `${start} During.${marker} Done.` },
        { label: "Stopped.", text: `${start} During.${marker} Done. Stopped.\uE200cite\uE202turn42view`, end: 3 },
      ]
      for (const { label, text, end } of frames) {
        if (text !== start) h.sync.set("part", id, 0, (part) => part.type === "text" ? { ...part, text, time: { start: 2, end } } : part)
        await wait(async () => {
          await h.app.renderOnce()
          return h.app.captureCharFrame().includes(label)
        })
        const frame = h.app.captureCharFrame()
        expect(frame).not.toContain("turn42")
        expect(frame).not.toContain("\uE200")
        expect(h.sync.data.part[id][0]).toMatchObject({ text })
      }
      const copy = spyOn(Clipboard, "copy").mockResolvedValue(undefined)
      try {
        h.command.trigger("messages.copy")
        h.command.trigger("session.copy")
        const clean = "First. Next. During. Done. Stopped."
        expect(copy.mock.calls[0][0]).toBe(clean)
        expect(copy.mock.calls[1][0]).toContain(clean)
        expect(copy.mock.calls[1][0]).not.toContain("turn42")

        const example = `Example: \`\`literal \`\n${marker.replaceAll("turn42", "turn77")}\`\` End.`
        const text = `${example}${marker}`
        h.sync.set("part", id, 0, (part) => part.type === "text" ? { ...part, text } : part)
        await wait(async () => {
          await h.app.renderOnce()
          return h.app.captureCharFrame().includes("turn77view2")
        })
        expect(h.app.captureCharFrame()).not.toContain("turn42")
        h.command.trigger("messages.copy")
        h.command.trigger("session.copy")
        expect(copy.mock.calls[2][0]).toBe(example)
        expect(copy.mock.calls[3][0]).toContain(example)
        expect(copy.mock.calls[3][0]).not.toContain("turn42")
        expect(h.sync.data.part[id][0]).toMatchObject({ text })
      } finally {
        copy.mockRestore()
      }
    } finally {
      try {
        h.app.renderer.destroy()
      } finally {
        h.restore()
      }
    }
  }, 20000)

  test("mode list has no orchestrator when disabled; Tab tip does not mention it", async () => {
    const fs = await import("fs/promises")
    const path = await import("path")
    const os = await import("os")
    const dir = await fs.mkdtemp(path.join(process.env.HOME || os.homedir(), "tui-orch-agent-"))
    try {
      await Instance.provide({
        directory: dir,
        fn: async () => {
          await Effect.runPromise(
            Agent.Service.use((svc) =>
              svc.list().pipe(
                Effect.map((agents) => {
                  const names = agents.map((a) => a.name)
                  expect(names).not.toContain("orchestrator")
                  expect(names).toContain("build")
                }),
              ),
            ).pipe(Effect.provide(Agent.defaultLayer)),
          )
        },
      })
    } finally {
      await fs.rm(dir, { recursive: true, force: true })
    }
    const tips = buildTipKeys("darwin")
    expect(tips).toContain("tui.tips.tab_agent")
    expect(tips).not.toContain("tui.tips.tab_agent_orchestrator")
  })

  test.each([SUBMIT, "/delegate"])("home rejects an unavailable Persistent selection for %s before creating a session", async (input) => {
    const h = await mountApp(createFetch(), {})
    try {
      await wait(async () => {
        await h.app.renderOnce()
        return h.promptRef.current != null && h.local.model.current() != null && h.local.agent.current() != null
      })
      h.local.model.variant.resume({ ...h.local.model.current()!, variant: "persistent" })
      expect(h.local.model.variant.current()).toBeUndefined()
      const prompt = h.promptRef.current!
      prompt.set({ input, parts: [] })
      prompt.submit()
      await wait(async () => {
        await h.app.renderOnce()
        return h.app.captureCharFrame().includes("Persistent is unavailable")
      })
      expect(h.http.posts.filter((post) => post.path === "/session")).toHaveLength(0)
    } finally {
      try {
        // A rejected prompt would otherwise be stashed for the next app mount.
        h.promptRef.current?.reset()
        h.app.renderer.destroy()
      } finally {
        h.restore()
      }
    }
  }, 20000)

  test("production App -c continues the existing root (history + same-session submit + stable dir)", async () => {
    const http = createFetch({ sessions: { [DIR]: ["ses_existing_root"] } })
    const h = await mountApp(http, { continue: true })
    try {
      // Production continue effect navigates off the dummy route to the newest root.
      await wait(() => h.route.data.type === "session" && h.route.data.sessionID === "ses_existing_root", 8000)
      expect(h.route.data.type).toBe("session")
      if (h.route.data.type === "session") expect(h.route.data.sessionID).toBe("ses_existing_root")

      // History from the production message load path must appear in the frame.
      await wait(async () => {
        await h.app.renderOnce()
        return h.app.captureCharFrame().includes(HIST)
      }, 5000)

      // Production PromptRef: set input + submit() — the same path the user hits.
      await wait(async () => {
        await h.app.renderOnce()
        return h.promptRef.current != null
      }, 8000)
      const prompt = h.promptRef.current!
      h.local.model.variant.resume({ providerID: "test", modelID: "test-model", variant: "" }, "ses_existing_root")
      prompt.set({ input: SUBMIT, parts: [] })
      prompt.submit()
      await wait(() => http.posts.some((p) => p.method === "POST" && p.path.includes("prompt_async")), 3000)
      const submitPosts = http.posts.filter((p) => p.method === "POST" && p.path.includes("prompt_async"))
      expect(submitPosts.length).toBeGreaterThan(0)
      // Target is the RESTORED session, chosen by production Prompt — not a
      // sessionID we passed into the SDK call.
      expect(submitPosts[0]!.path).toContain("ses_existing_root")
      expect(submitPosts[0].body).toMatchObject({ variant: "" })
      expect(JSON.stringify(submitPosts[0]!.body)).toContain(SUBMIT)
      // Real SDK directory + request directory stay on the launch dir.
      // POST directory is the x-mimocode-directory header — no `?? DIR` fallback.
      expect(h.sdk.directory).toBe(DIR)
      expect(submitPosts[0]!.directory).toBe(DIR)
      expect(http.posts.filter((p) => p.method === "POST" && p.path === "/session").length).toBe(0)
    } finally {
      try {
        h.app.renderer.destroy()
      } finally {
        h.restore()
      }
    }
  }, 20000)

  test("production App -s navigates itself to the requested session (no pre-set route)", async () => {
    const http = createFetch({ sessions: { [DIR]: ["ses_target", "ses_other"] } })
    // No initialRoute for -s: production tui() only pre-routes continue.
    const h = await mountApp(http, { sessionID: "ses_target" })
    try {
      // App onMount must navigate from home → session.
      await wait(() => h.route.data.type === "session")
      expect(h.route.data.type).toBe("session")
      if (h.route.data.type === "session") expect(h.route.data.sessionID).toBe("ses_target")
      await wait(() => h.app.captureCharFrame().includes(HIST))
      expect(h.sdk.directory).toBe(DIR)
      expect(http.posts.filter((p) => p.method === "POST" && p.path === "/session").length).toBe(0)
    } finally {
      try {
        h.app.renderer.destroy()
      } finally {
        h.restore()
      }
    }
  })

  test("C7 mount failure restores TuiPluginRuntime.init", async () => {
    const original = TuiPluginRuntime.init
    const http = createFetch()
    await expect(mountApp(http, { failMount: true })).rejects.toThrow("forced mount failure")
    expect(TuiPluginRuntime.init).toBe(original)
  })

  test("mode cycle actually switches among build/plan only — no orchestrator", async () => {
    // Backend /agent no longer returns orchestrator (feature deleted). Cycle the
    // production local.agent.move. With history present the free-switch lock
    // only allows build↔plan — assert a real transition inside that rule.
    const http = createFetch({ sessions: { [DIR]: ["ses_m"] }, includeOrchestrator: false })
    const h = await mountApp(http, { sessionID: "ses_m" })
    try {
      await wait(() => h.sync.data.agent.length > 0)
      await wait(() => h.local.agent.current() !== undefined)
      await wait(() => h.app.captureCharFrame().includes(HIST))
      const start = h.local.agent.current()!.name
      expect(["build", "plan"]).toContain(start)
      const seen = new Set<string>([start])
      for (let i = 0; i < 4; i++) {
        h.local.agent.move(1)
        await Bun.sleep(5)
        const cur = h.local.agent.current()?.name
        if (cur) seen.add(cur)
      }
      expect(seen.has("orchestrator")).toBe(false)
      expect([...seen].every((n) => ["build", "plan"].includes(n))).toBe(true)
      // Real state change: at least one successful switch away from start.
      expect(seen.size).toBeGreaterThan(1)
      expect(h.route.data.type).toBe("session")
      if (h.route.data.type === "session") expect(h.route.data.sessionID).toBe("ses_m")
      expect(h.sdk.directory).toBe(DIR)
    } finally {
      try {
        h.app.renderer.destroy()
      } finally {
        h.restore()
      }
    }
  })

  test("UserMessageView: synthetic actor-notification card vs same XML with synthetic:false", async () => {
    const xml = renderActorNotification({
      actorID: "child",
      description: "task",
      status: "completed",
      result: "MAIN-RESULT",
    })
    const synthetic = await mountUserMessage([{ type: "text", text: xml, synthetic: true } as Part])
    try {
      await synthetic.renderOnce()
      const frame = synthetic.captureCharFrame()
      expect(frame).toContain("Subagent completed")
      expect(frame).toContain("task")
      expect(frame).not.toContain("<actor-notification")
    } finally {
      synthetic.renderer.destroy()
    }
    const plain = await mountUserMessage([{ type: "text", text: xml, synthetic: false } as Part])
    try {
      await plain.renderOnce()
      const frame = plain.captureCharFrame()
      expect(frame).not.toContain("Subagent completed")
      expect(frame).toContain("actor-notification")
    } finally {
      plain.renderer.destroy()
    }
  })
})

describe("never-ask in the production TUI", () => {
  async function requestedValue(req: Request) {
    const body: unknown = await req.json()
    if (!body || typeof body !== "object" || !("enabled" in body) || typeof body.enabled !== "boolean")
      throw new Error("Expected a never-ask request")
    return body.enabled
  }

  test.each([
    { name: "home", args: {}, target: undefined },
    { name: "-s", args: { sessionID: "ses_root" }, target: "ses_root" },
    { name: "-c", args: { continue: true }, target: "ses_root" },
    { name: "-s --fork", args: { sessionID: "ses_root", fork: true }, target: "ses_child" },
    { name: "-c --fork", args: { continue: true, fork: true }, target: "ses_child" },
  ])("never-ask initializes only the verified $name destination", async ({ args, target }) => {
    const writes: (string | null)[] = []
    const claims: string[] = []
    const gate = Promise.withResolvers<void>()
    const http = createFetch({
      sessions: { [DIR]: ["ses_root"] },
      async respond(url, req) {
        if (url.pathname === "/experimental/workspace") return Response.json([{ id: "ws_target" }])
        if (url.pathname === "/session/ses_root/fork") return Response.json({ id: "ses_child" })
        // The root list has no workspace. The checked session does.
        if (target && url.pathname === "/session/" + target) {
          return Response.json({ ...sessionRow(target, DIR, 100), workspaceID: "ws_target" })
        }
        if (url.pathname !== "/question/never-ask" || req.method !== "POST") return undefined
        writes.push(url.searchParams.get("workspace"))
        await gate.promise
        return Response.json(true)
      },
    })
    const h = await mountApp(http, { ...args, neverAsk: true, onNeverAskConfirmed: ({ id }) => claims.push(id) })
    try {
      await wait(() => writes.length > 0)
      expect(claims).toEqual([])
      expect(h.local.neverAsk.current()).toBeUndefined()
      expect(http.gets.some((r) => r.path === "/session/dummy")).toBe(false)
      gate.resolve()
      await wait(() => h.local.neverAsk.current() === true)
      expect(writes).toEqual([target ? "ws_target" : null])
      expect(claims).toEqual(target ? [target] : [])
      expect(http.posts.filter((r) => r.path === "/question/never-ask")).toEqual([
        { method: "POST", path: "/question/never-ask", body: { enabled: true }, directory: DIR },
      ])
    } finally {
      gate.resolve()
      h.app.renderer.destroy()
      h.restore()
    }
  }, 20000)

  test.each(["missing", "empty", "fork", "unverified", "foreign"])(
    "never-ask does not transfer the initial target to a manually selected session (%s)",
    async (reason) => {
      const http = createFetch({
        respond(url) {
          if (url.pathname === "/session/ses_bad") {
            if (reason === "missing") return Response.json({}, { status: 404 })
            if (reason === "foreign") return Response.json(sessionRow("ses_bad", "/tmp/elsewhere", 100))
            return Response.json({ ...sessionRow("ses_bad", DIR, 100), parentID: "ses_parent" })
          }
          if (url.pathname === "/session/ses_bad/actors" || url.pathname === "/session/ses_bad/fork")
            return Response.json({}, { status: 503 })
          return undefined
        },
      })
      const args = reason === "empty" ? { continue: true } : { sessionID: "ses_bad", fork: reason === "fork" }
      const h = await mountApp(http, { ...args, neverAsk: true })
      try {
        if (reason === "foreign") await wait(() => http.gets.some((r) => r.path === "/session/ses_bad/message"))
        else await wait(() => h.route.data.type === "home" && h.local.neverAsk.current() === false)
        h.route.navigate({ type: "session", sessionID: "ses_manual" })
        await wait(
          () => http.gets.some((r) => r.path === "/session/ses_manual") && h.local.neverAsk.current() === false,
        )
        expect(http.posts.filter((r) => r.path === "/question/never-ask")).toEqual([])
      } finally {
        h.app.renderer.destroy()
        h.restore()
      }
    },
    20000,
  )

  test("never-ask reads on navigation and serializes changes across a round trip", async () => {
    const gate = Promise.withResolvers<void>()
    const values = new Map<string, boolean>([[DIR, true]])
    const writes: unknown[] = []
    const http = createFetch({
      async respond(url, req) {
        if (url.pathname !== "/question/never-ask") return undefined
        const key = requestDirectory(req)!
        if (req.method === "GET") return Response.json(values.get(key) ?? false)
        const enabled = await requestedValue(req)
        writes.push([key, enabled])
        if (writes.length === 1) await gate.promise
        values.set(key, enabled)
        return Response.json(enabled)
      },
    })
    const h = await mountApp(http, {})
    try {
      const mode = h.local.neverAsk
      await wait(() => mode.current() === true)
      const first = mode.toggle()
      const second = mode.toggle()
      await wait(() => writes.length === 1)
      h.sdk.switchDirectory("/tmp/other")
      await wait(() => mode.current() === false)
      expect(writes).toEqual([[DIR, false]])
      gate.resolve()
      await Promise.all([first, second])
      expect(writes).toEqual([[DIR, false], [DIR, true]])
      expect(mode.current()).toBe(false)
      h.sdk.switchDirectory(DIR)
      await wait(() => mode.current() === true)
      expect(writes).toHaveLength(2)
    } finally {
      gate.resolve()
      h.app.renderer.destroy()
      h.restore()
    }
  }, 20000)

  test("never-ask never re-seeds after an explicit opt-out or a workspace switch", async () => {
    let enabled = false
    const http = createFetch({
      async respond(url, req) {
        if (url.pathname === "/experimental/workspace") return Response.json([{ id: "ws_first" }])
        if (url.pathname === "/session/ses_first")
          return Response.json({ ...sessionRow("ses_first", DIR, 100), workspaceID: "ws_first" })
        if (url.pathname !== "/question/never-ask") return undefined
        if (url.searchParams.get("workspace") !== "ws_first") return Response.json(true)
        if (req.method === "POST") enabled = await requestedValue(req)
        return Response.json(enabled)
      },
    })
    const h = await mountApp(http, { sessionID: "ses_first", neverAsk: true })
    try {
      const mode = h.local.neverAsk
      await wait(() => enabled && mode.current() === true)
      await mode.toggle()
      expect(mode.current()).toBe(false)
      h.route.navigate({ type: "session", sessionID: "ses_second" })
      await wait(() => mode.current() === true)
      h.route.navigate({ type: "session", sessionID: "ses_first" })
      await wait(() => mode.current() === false)
      expect(http.posts.filter((r) => r.path === "/question/never-ask").map((p) => p.body)).toEqual([
        { enabled: true },
        { enabled: false },
      ])
    } finally {
      h.app.renderer.destroy()
      h.restore()
    }
  }, 20000)

  test("never-ask rechecks when a running session changes workspace without changing its id", async () => {
    let workspaceID = "ws_a"
    const http = createFetch({
      respond(url, req) {
        const row = { ...sessionRow("ses_same", DIR, 100), workspaceID }
        if (url.pathname === "/experimental/workspace") return Response.json([{ id: "ws_a" }, { id: "ws_b" }])
        if (url.pathname === "/session") return Response.json([row])
        if (url.pathname === "/session/ses_same") return Response.json(row)
        if (url.pathname === "/question/never-ask" && req.method === "GET")
          return Response.json(url.searchParams.get("workspace") === "ws_a")
        return undefined
      },
    })
    const h = await mountApp(http, { sessionID: "ses_same" })
    try {
      await wait(() => h.local.neverAsk.current() === true)
      workspaceID = "ws_b"
      await h.sync.session.refresh()
      await wait(() => h.local.neverAsk.current() === false)
      expect(http.gets.some((r) => r.path === "/question/never-ask" && r.search.includes("workspace=ws_b"))).toBe(true)
    } finally {
      h.app.renderer.destroy()
      h.restore()
    }
  }, 20000)

  test.each(["lookup", "write", "lost"])("never-ask resumes once after a refused directory switch during %s", async (stage) => {
    const gate = Promise.withResolvers<void>()
    let lookups = 0
    let attempts = 0
    let settled = 0
    let enabled = false
    const http = createFetch({
      async respond(url, req) {
        if (url.pathname === "/session/ses_return" && ++lookups === 1 && stage === "lookup") await gate.promise
        if (url.pathname !== "/question/never-ask") return undefined
        if (req.method === "POST") {
          attempts++
          if (stage !== "lookup") await gate.promise
          if (stage === "lost" && attempts === 1) return Response.json({}, { status: 503 })
          enabled = await requestedValue(req)
        }
        return Response.json(enabled)
      },
    })
    const h = await mountApp(http, { sessionID: "ses_return", neverAsk: true, onNeverAskConfirmed: () => settled++ })
    try {
      await wait(() => stage === "lookup" ? lookups > 0 : attempts > 0)
      h.sdk.switchDirectory("/tmp/refused")
      h.sdk.switchDirectory(DIR)
      await wait(() => lookups > 1)
      gate.resolve()
      if (stage === "lost") {
        // A read of false after re-verification is not an explicit opt-out.
        await wait(() => h.toast.currentToast?.variant === "error")
        expect(settled).toBe(0)
        await h.local.neverAsk.toggle()
      }
      await wait(() => settled === 1 && h.local.neverAsk.current() === true)
      const writes = http.posts.filter((r) => r.path === "/question/never-ask")
      expect(writes.map((r) => r.directory)).toEqual(stage === "lost" ? [DIR, DIR] : [DIR])
    } finally {
      gate.resolve()
      h.app.renderer.destroy()
      h.restore()
    }
  }, 20000)

  test.each([false, true])("never-ask waits for a confirmed opt-out before claiming (retry=%s)", async (retry) => {
    const first = Promise.withResolvers<void>()
    const second = Promise.withResolvers<void>()
    let settled = 0
    let attempts = 0
    const http = createFetch({
      async respond(url, req) {
        if (url.pathname !== "/question/never-ask" || req.method !== "POST") return undefined
        await (++attempts === 1 ? first : second).promise
        if (retry && attempts === 2) return Response.json({}, { status: 503 })
        return Response.json(await requestedValue(req))
      },
    })
    const h = await mountApp(http, { sessionID: "ses_launch", neverAsk: true, onNeverAskConfirmed: () => settled++ })
    try {
      await wait(() => attempts === 1)
      const toggle = h.local.neverAsk.toggle()
      first.resolve()
      await wait(() => attempts === 2)
      expect(settled).toBe(0)
      expect(h.local.neverAsk.starting()).toBe(true)
      second.resolve()
      await toggle
      if (retry) {
        expect(settled).toBe(0)
        expect(h.local.neverAsk.failed()).toBe(true)
        await h.local.neverAsk.toggle()
        expect(attempts).toBe(3)
      }
      expect(h.local.neverAsk.current()).toBe(false)
      expect(settled).toBe(1)
    } finally {
      first.resolve()
      second.resolve()
      h.app.renderer.destroy()
      h.restore()
    }
  }, 20000)

  test("never-ask never submits a fork prompt to home and prefers the explicit parent", async () => {
    const gate = Promise.withResolvers<void>()
    const http = createFetch({
      sessions: { [DIR]: ["ses_explicit", "ses_latest"] },
      async respond(url, req) {
        if (url.pathname.endsWith("/fork")) {
          await gate.promise
          return Response.json({ id: "ses_child" })
        }
        if (url.pathname === "/question/never-ask" && req.method === "POST") return Response.json(true)
        return undefined
      },
    })
    const h = await mountApp(http, {
      continue: true,
      sessionID: "ses_explicit",
      fork: true,
      neverAsk: true,
      prompt: SUBMIT,
    })
    try {
      await wait(() => http.posts.some((r) => r.path.endsWith("/fork")) && h.sync.status === "complete")
      await h.app.renderOnce()
      expect(http.posts.map((r) => r.path)).toEqual(["/session/ses_explicit/fork"])
      h.sdk.switchDirectory("/tmp/refused")
      h.sdk.switchDirectory(DIR)
      gate.resolve()
      await wait(() => h.local.neverAsk.current() === true && h.promptRef.current?.current.input === SUBMIT)
      expect(h.route.data).toMatchObject({ type: "session", sessionID: "ses_child" })
      const changes = http.posts.filter((r) => r.path !== "/experimental/model-selection")
      expect(changes.map((r) => r.path)).toEqual(["/session/ses_explicit/fork", "/question/never-ask"])
    } finally {
      gate.resolve()
      h.promptRef.current?.reset()
      h.app.renderer.destroy()
      h.restore()
    }
  }, 20000)

  test("never-ask honors an opt-out already checking a canonical path when navigating away", async () => {
    const canonical = "/tmp/canonical"
    const gate = Promise.withResolvers<void>()
    let delayed = false
    let waiting = false
    const http = createFetch({
      async respond(url, req) {
        if (url.pathname === "/session/ses_here") return Response.json(sessionRow("ses_here", canonical, 100))
        if (url.pathname === "/question/never-ask") return Response.json(req.method === "GET")
        if (url.pathname !== "/path") return undefined
        if (delayed) {
          waiting = true
          await gate.promise
        }
        return Response.json({ directory: canonical, worktree: canonical, state: "/state", config: "/config", home: "/" })
      },
    })
    const h = await mountApp(http, { sessionID: "ses_here" })
    try {
      await wait(() => h.local.neverAsk.current() === true)
      delayed = true
      const change = h.local.neverAsk.toggle()
      await wait(() => waiting)
      h.sdk.switchDirectory("/tmp/other")
      gate.resolve()
      await change
      expect(http.posts.filter((r) => r.path === "/question/never-ask")).toEqual([
        { method: "POST", path: "/question/never-ask", body: { enabled: false }, directory: DIR },
      ])
      expect(h.local.neverAsk.current()).toBeUndefined()
    } finally {
      gate.resolve()
      h.app.renderer.destroy()
      h.restore()
    }
  }, 20000)

  test.each(["transport", "status", "mismatch"])("never-ask waits for a confirmed retry after %s failure", async (kind) => {
    let attempts = 0
    let settled = 0
    const http = createFetch({
      async respond(url, req) {
        if (url.pathname !== "/question/never-ask") return undefined
        // The first POST might have landed even though its reply was lost.
        if (req.method === "GET") return Response.json(true)
        if (++attempts > 1) return Response.json(await requestedValue(req))
        if (kind === "transport") throw new Error("offline")
        if (kind === "status") return Response.json({ error: "unavailable" }, { status: 503 })
        return Response.json(false)
      },
    })
    const h = await mountApp(http, { sessionID: "ses_retry", neverAsk: true, onNeverAskConfirmed: () => settled++ })
    try {
      await wait(() => h.toast.currentToast?.variant === "error")
      expect(settled).toBe(0)
      expect(h.local.neverAsk.starting()).toBe(false)
      expect(h.local.neverAsk.current()).toBeUndefined()
      expect(h.toast.currentToast?.message).toContain("/never-ask")
      await Promise.all([h.local.neverAsk.toggle(), h.local.neverAsk.toggle()])
      expect(h.local.neverAsk.current()).toBe(true)
      expect(attempts).toBe(2)
      expect(settled).toBe(1)
      await h.local.neverAsk.toggle()
      expect(h.local.neverAsk.current()).toBe(false)
      expect(settled).toBe(1)
    } finally {
      h.app.renderer.destroy()
      h.restore()
    }
  }, 20000)

  test("never-ask retries a pasted command on home without creating a session", async () => {
    let attempts = 0
    const http = createFetch({
      respond(url, req) {
        if (url.pathname === "/question/never-ask" && req.method === "POST") return Response.json(++attempts > 1)
        return undefined
      },
    })
    const h = await mountApp(http, { neverAsk: true })
    try {
      await wait(() => h.toast.currentToast?.variant === "error" && !!h.promptRef.current && !!h.local.agent.current())
      const prompt = h.promptRef.current!
      prompt.set({ input: "/never-ask ", parts: [] })
      prompt.submit()
      await wait(() => h.local.neverAsk.current() === true)
      expect(attempts).toBe(2)
      expect(prompt.current.input).toBe("")
      expect(http.posts.some((p) => p.path === "/session")).toBe(false)
    } finally {
      h.promptRef.current?.reset()
      h.app.renderer.destroy()
      h.restore()
    }
  }, 20000)

  test("never-ask keeps the launch prompt in the editor until a successful retry", async () => {
    const first = Promise.withResolvers<void>()
    let attempts = 0
    const http = createFetch({
      async respond(url, req) {
        if (url.pathname !== "/question/never-ask" || req.method !== "POST") return undefined
        if (++attempts > 1) return Response.json(await requestedValue(req))
        await first.promise
        return Response.json({}, { status: 503 })
      },
    })
    const h = await mountApp(http, { neverAsk: true, prompt: SUBMIT })
    try {
      await wait(() => attempts === 1 && h.local.model.ready && h.promptRef.current?.current.input === SUBMIT)
      expect(http.posts.some((p) => p.path === "/session")).toBe(false)
      first.resolve()
      await wait(() => h.toast.currentToast?.variant === "error")
      await h.app.renderOnce()
      expect(h.promptRef.current?.current.input).toBe(SUBMIT)
      expect(http.posts.some((p) => p.path === "/session" || p.path.endsWith("/prompt_async"))).toBe(false)
      await h.local.neverAsk.toggle()
      await wait(() => http.posts.some((p) => p.path.endsWith("/prompt_async")))
      expect(http.posts.filter((p) => p.path === "/session")).toHaveLength(1)
      const sent = http.posts.filter((p) => p.path.endsWith("/prompt_async"))
      expect(sent).toHaveLength(1)
      expect(JSON.stringify(sent[0].body)).toContain(SUBMIT)
    } finally {
      first.resolve()
      h.promptRef.current?.reset()
      h.app.renderer.destroy()
      h.restore()
    }
  }, 20000)

  test.each(["modified", "restored", "attachment", "switch"])(
    "never-ask preserves edits and never sends the original prompt to another directory (%s)",
    async (change) => {
      const gate = Promise.withResolvers<void>()
      let writing = false
      const http = createFetch({
        async respond(url, req) {
          if (url.pathname !== "/question/never-ask" || req.method !== "POST") return undefined
          writing = true
          await gate.promise
          return Response.json(true)
        },
      })
      const h = await mountApp(http, { neverAsk: true, prompt: SUBMIT })
      try {
        await wait(() => writing && h.local.model.ready && h.promptRef.current?.current.input === SUBMIT)
        const editor = h.promptRef.current!
        if (change === "switch") h.sdk.switchDirectory("/tmp/example")
        else if (change === "attachment") {
          editor.set({
            input: SUBMIT,
            parts: [{
              type: "file",
              mime: "text/plain",
              url: "file:///tmp/example",
              source: {
                type: "file",
                path: "/tmp/example",
                text: { start: 0, end: SUBMIT.length, value: SUBMIT },
              },
            }],
          })
        } else {
          editor.set({ input: "revised", parts: [] })
          if (change === "restored") editor.set({ input: SUBMIT, parts: [] })
        }
        gate.resolve()
        await wait(() => h.local.neverAsk.current() === (change !== "switch"))
        await h.app.renderOnce()
        expect(http.posts.some((p) => p.path === "/session" || p.path.endsWith("/prompt_async"))).toBe(false)
        expect(editor.current.input).toBe(change === "modified" ? "revised" : SUBMIT)
        expect(editor.current.parts.length).toBe(change === "attachment" ? 1 : 0)
      } finally {
        gate.resolve()
        h.promptRef.current?.reset()
        h.app.renderer.destroy()
        h.restore()
      }
    },
    20000,
  )

  test("a fresh app without the flag still submits its own launch prompt once", async () => {
    const http = createFetch()
    const h = await mountApp(http, { prompt: SUBMIT })
    try {
      await wait(() => http.posts.some((p) => p.path.endsWith("/prompt_async")))
      expect(http.posts.filter((p) => p.path === "/question/never-ask")).toEqual([])
      expect(http.posts.filter((p) => p.path === "/session")).toHaveLength(1)
      expect(http.posts.filter((p) => p.path.endsWith("/prompt_async"))).toHaveLength(1)
    } finally {
      h.promptRef.current?.reset()
      h.app.renderer.destroy()
      h.restore()
    }
  }, 20000)

  test.each([false, true])("never-ask ignores late success until an explicit retry (replace client=%s)", async (replace) => {
    const first = Promise.withResolvers<void>()
    let attempts = 0
    const claims: string[] = []
    const http = createFetch({
      async respond(url, req) {
        if (url.pathname !== "/question/never-ask" || req.method !== "POST") return undefined
        if (++attempts === 1) await first.promise
        return Response.json(await requestedValue(req))
      },
    })
    const h = await mountApp(http, { sessionID: "ses_late", neverAsk: true, onNeverAskConfirmed: ({ id }) => claims.push(id) })
    try {
      const mode = h.local.neverAsk
      await wait(() => attempts === 1)
      if (replace) {
        const previous = h.sdk.client
        h.sdk.switchDirectory(DIR)
        expect(h.sdk.client).not.toBe(previous)
        await wait(() => http.gets.filter((r) => r.path === "/session/ses_late").length > 1)
      }
      await wait(() => h.toast.currentToast?.variant === "error", 20000)
      const warning = h.toast.currentToast?.message
      expect(warning).toContain("/never-ask")
      expect(mode.starting()).toBe(false)
      expect(mode.canAutoSubmit()).toBe(false)
      expect(claims).toEqual([])
      await mode.toggle()
      expect(attempts).toBe(1)
      first.resolve()
      await wait(() => h.toast.currentToast?.variant === "error" && h.toast.currentToast.message !== warning)
      expect(mode.current()).toBeUndefined()
      expect(claims).toEqual([])
      await mode.toggle()
      expect(mode.current()).toBe(true)
      expect(attempts).toBe(2)
      expect(claims).toEqual(["ses_late"])
    } finally {
      first.resolve()
      h.app.renderer.destroy()
      h.restore()
    }
  }, 35000)

  test.each(["workspace", "directory"])("never-ask ignores an old launch reply after the session changes %s", async (change) => {
    let directory = DIR
    const gate = Promise.withResolvers<void>()
    let workspaceID = "ws_first"
    const claims: string[] = []
    const writes: (string | null)[] = []
    const http = createFetch({
      async respond(url, req) {
        const row = { ...sessionRow("ses_moved", directory, 100), workspaceID }
        if (url.pathname === "/experimental/workspace") return Response.json([{ id: "ws_first" }, { id: "ws_next" }])
        if (url.pathname === "/session") return Response.json([row])
        if (url.pathname === "/session/ses_moved") return Response.json(row)
        if (url.pathname !== "/question/never-ask" || req.method !== "POST") return undefined
        writes.push(url.searchParams.get("workspace"))
        await gate.promise
        return Response.json(true)
      },
    })
    const h = await mountApp(http, { sessionID: "ses_moved", neverAsk: true, onNeverAskConfirmed: ({ id }) => claims.push(id) })
    try {
      await wait(() => writes.length === 1)
      if (change === "workspace") workspaceID = "ws_next"
      else directory = "/tmp/moved"
      await h.sync.session.refresh()
      if (change === "directory") gate.resolve()
      await wait(() => h.local.neverAsk.current() === false)
      gate.resolve()
      await h.app.renderOnce()
      expect(h.local.neverAsk.current()).toBe(false)
      expect(h.local.neverAsk.canAutoSubmit()).toBe(false)
      expect(writes).toEqual(["ws_first"])
      expect(claims).toEqual([])
    } finally {
      gate.resolve()
      h.app.renderer.destroy()
      h.restore()
    }
  }, 20000)
})
