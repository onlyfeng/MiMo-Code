import { createSimpleContext } from "./helper"

export type SessionTarget = { id: string; directory: string; workspaceID?: string }

export interface Args {
  model?: string
  agent?: string
  prompt?: string
  continue?: boolean
  sessionID?: string
  fork?: boolean
  neverAsk?: boolean
  onNeverAskConfirmed?: (target: SessionTarget, enabled: boolean) => void
}

export const { use: useArgs, provider: ArgsProvider } = createSimpleContext({
  name: "Args",
  init: (props: Args) => props,
})
