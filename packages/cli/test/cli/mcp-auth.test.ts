import { expect, test } from "bun:test"
import yargs from "yargs"
import { McpAuthCommand } from "../../src/cli/cmd/mcp"

function parse(...flags: string[]) {
  return yargs(["auth", "example", ...flags])
    .parserConfiguration({ "populate--": true })
    .exitProcess(false)
    .strict()
    .command({ ...McpAuthCommand, handler() {} })
    .parseSync()
}

test("mcp auth parses --no-browser as an explicit opt-in", () => {
  expect(parse()).toMatchObject({ name: "example", noBrowser: false, registration: "auto" })
  expect(parse("--no-browser", "--registration", "dcr")).toMatchObject({
    name: "example",
    noBrowser: true,
    registration: "dcr",
  })
})
