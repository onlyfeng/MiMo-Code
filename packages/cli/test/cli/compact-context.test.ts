import { expect, test } from "bun:test"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { prepareConfigDependencies, tmpdir } from "../fixture/fixture"

test.each([
  { name: "default", configured: undefined, args: [], expected: undefined },
  { name: "project opt-in", configured: true, args: [], expected: true },
  { name: "CLI opt-in", configured: false, args: ["--compact-context"], expected: true },
  { name: "CLI opt-out", configured: true, args: ["--no-compact-context"], expected: false },
])(
  "debug config resolves compact context from $name",
  async ({ configured, args, expected }) => {
    await using project = await tmpdir({ git: true, config: { compact_context: configured } })
    const runtime = path.join(project.path, "runtime")
    await prepareConfigDependencies(path.join(runtime, "config"))
    const env: NodeJS.ProcessEnv = { ...process.env, MIMOCODE_HOME: runtime, MIMOCODE_DISABLE_MODELS_FETCH: "true" }
    for (const key of [
      "MIMOCODE_CONFIG",
      "MIMOCODE_CONFIG_CONTENT",
      "MIMOCODE_CONFIG_DEFAULTS",
      "MIMOCODE_CONFIG_DIR",
      "MIMOCODE_EXPERIMENTAL",
      "MIMOCODE_MCP_TOOL_SEARCH",
      "MIMOCODE_CODEX_MODE",
    ])
      delete env[key]
    const child = Bun.spawn({
      cmd: [
        process.execPath,
        "--conditions=browser",
        "--preload",
        fileURLToPath(import.meta.resolve("@opentui/solid/preload")),
        path.resolve("src/index.ts"),
        "--pure",
        "debug",
        "config",
        ...args,
      ],
      cwd: project.path,
      env,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    })
    const timer = setTimeout(() => child.kill(), 45_000)
    try {
      const [code, stdout, stderr] = await Promise.all([
        child.exited,
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
      ])
      expect(code, stderr).toBe(0)
      expect(JSON.parse(stdout).compact_context).toBe(expected)
      expect((await Bun.file(path.join(project.path, "mimocode.json")).json()).compact_context).toBe(configured)
    } finally {
      clearTimeout(timer)
      child.kill()
    }
  },
  60_000,
)
