import z from "zod"
import * as path from "path"
import { Effect } from "effect"
import * as Tool from "./tool"
import { LSP } from "../lsp"
import { createTwoFilesPatch } from "diff"
import DESCRIPTION from "./write.txt"
import COMPACT_DESCRIPTION from "./write.compact.txt"
import { Bus } from "../bus"
import { File } from "../file"
import { FileWatcher } from "../file/watcher"
import { Format } from "../format"
import { AppFileSystem } from "@mimo-ai/shared/filesystem"
import { Instance } from "../project/instance"
import { SessionCwd } from "./session-cwd"
import { assertWriteAllowed, askEditUnlessMemory } from "./external-directory"
import { resolveCurrentSessionPath } from "@/session/memory-path-template"

const MAX_PROJECT_DIAGNOSTICS_FILES = 5

function makeParameters(compact: boolean) {
  const field = Tool.fieldDescriptions(compact)
  return z.object({
    content: z.string().meta(field("The content to write to the file")),
    file_path: z.string().meta(field("Path to the file to write")),
  })
}

export const WriteTool = Tool.define(
  "write",
  Effect.gen(function* () {
    const lsp = yield* LSP.Service
    const fs = yield* AppFileSystem.Service
    const bus = yield* Bus.Service
    const format = yield* Format.Service

    return (compact: boolean) => Effect.succeed({
      description: compact ? COMPACT_DESCRIPTION : DESCRIPTION,
      parameters: makeParameters(compact),
      execute: (params: { content: string; file_path: string }, ctx: Tool.Context) =>
        Effect.gen(function* () {
          const inputPath = resolveCurrentSessionPath(params.file_path, ctx.sessionID)
          const filepath = path.isAbsolute(inputPath) ? inputPath : path.join(SessionCwd.get(ctx.sessionID), inputPath)
          yield* assertWriteAllowed(ctx, filepath)

          const exists = yield* fs.existsSafe(filepath)
          const contentOld = exists ? yield* fs.readFileString(filepath) : ""

          const preview = createTwoFilesPatch(filepath, filepath, contentOld, params.content)
          yield* askEditUnlessMemory(ctx, filepath, {
            patterns: [path.relative(Instance.worktree, filepath)],
            diff: preview,
          })

          yield* fs.writeWithDirs(filepath, params.content)
          yield* format.file(filepath)
          yield* bus.publish(File.Event.Edited, { file: filepath })
          yield* bus.publish(FileWatcher.Event.Updated, {
            file: filepath,
            event: exists ? "change" : "add",
          })
          const diff = createTwoFilesPatch(filepath, filepath, contentOld, yield* fs.readFileString(filepath))

          let output = "Wrote file successfully."
          yield* lsp.touchFile(filepath, true)
          const diagnostics = yield* lsp.diagnostics()
          const normalizedFilepath = AppFileSystem.normalizePath(filepath)
          let projectDiagnosticsCount = 0
          for (const [file, issues] of Object.entries(diagnostics)) {
            const current = file === normalizedFilepath
            if (!current && projectDiagnosticsCount >= MAX_PROJECT_DIAGNOSTICS_FILES) continue
            const block = LSP.Diagnostic.report(current ? filepath : file, issues)
            if (!block) continue
            if (current) {
              output += `\n\nLSP errors detected in this file, please fix:\n${block}`
              continue
            }
            projectDiagnosticsCount++
            output += `\n\nLSP errors detected in other files:\n${block}`
          }

          return {
            title: path.relative(Instance.worktree, filepath),
            metadata: {
              diagnostics,
              diff,
              filepath,
              exists: exists,
            },
            output,
          }
        }).pipe(Effect.orDie),
    })
  }),
)
