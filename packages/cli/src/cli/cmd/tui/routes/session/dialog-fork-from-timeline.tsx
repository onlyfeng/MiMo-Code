import { createMemo, onMount } from "solid-js"
import { useSync } from "@tui/context/sync"
import { DialogSelect, type DialogSelectOption } from "@tui/ui/dialog-select"
import type { TextPart } from "@mimo-ai/sdk/v2"
import { Locale } from "@/util"
import { useSDK } from "@tui/context/sdk"
import { useKV } from "@tui/context/kv"
import { useLocal } from "@tui/context/local"
import { useRoute } from "@tui/context/route"
import { useDialog, type DialogContext } from "../../ui/dialog"
import type { PromptInfo } from "@tui/component/prompt/history"
import { strip } from "@tui/component/prompt/part"
import * as Model from "@tui/util/model"

export function DialogForkFromTimeline(props: { sessionID: string; persistent?: boolean; onMove: (messageID?: string) => void }) {
  const sync = useSync()
  const dialog = useDialog()
  const sdk = useSDK()
  const kv = useKV()
  const local = useLocal()
  const route = useRoute()

  onMount(() => {
    dialog.setSize("large")
  })

  const options = createMemo((): DialogSelectOption<string | undefined>[] => {
    const messages = sync.data.message[props.sessionID]?.["main"] ?? []
    const last = messages.findLast((message) => message.role === "user")?.model
    const current = local.model.current()
    const active =
      current && current.providerID === last?.providerID && current.modelID === last.modelID && props.persistent
    const side = last && (last.variant === "persistent" || active)
      ? Model.sideChatVariant(Model.get(sync.data.provider, last.providerID, last.modelID))
      : undefined
    const fork = async (dialog: DialogContext, variant?: string) => {
      const forked = await sdk.client.session.fork({ sessionID: props.sessionID })
      if (!forked.data) return
      if (last && variant) kv.set(`side_chat:${forked.data.id}`, { ...last, variant, created: forked.data.time.created })
      route.navigate({ type: "session", sessionID: forked.data.id })
      dialog.clear()
    }
    const options: DialogSelectOption<string | undefined>[] = [
      { title: "Full session", value: undefined, onSelect: (dialog) => fork(dialog) },
    ]
    if (side) options.push({
      title: "Side chat (full session)", footer: side, value: "side-chat", onSelect: (dialog) => fork(dialog, side),
    })
    const result = [] as DialogSelectOption<string | undefined>[]
    for (const message of messages) {
      if (message.role !== "user") continue
      const part = (sync.data.part[message.id] ?? []).find(
        (x) => x.type === "text" && !x.synthetic && !x.ignored,
      ) as TextPart
      if (!part) continue
      result.push({
        title: part.text.replace(/\n/g, " "),
        value: message.id,
        footer: Locale.time(message.time.created),
        onSelect: async (dialog) => {
          const forked = await sdk.client.session.fork({
            sessionID: props.sessionID,
            messageID: message.id,
          })
          const parts = sync.data.part[message.id] ?? []
          const prompt = parts.reduce(
            (agg, part) => {
              if (part.type === "text") {
                if (!part.synthetic) agg.input += part.text
              }
              if (part.type === "file") agg.parts.push(strip(part))
              return agg
            },
            { input: "", parts: [] as PromptInfo["parts"] },
          )
          route.navigate({
            sessionID: forked.data!.id,
            type: "session",
            prompt,
          })
          dialog.clear()
        },
      })
    }
    return [...options, ...result.reverse()]
  })

  return <DialogSelect onMove={(option) => props.onMove(option.value === "side-chat" ? undefined : option.value)} title="Fork session" options={options()} />
}
