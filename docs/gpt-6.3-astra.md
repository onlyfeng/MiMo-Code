# 在 MiMo-Code 中使用 GPT-6.3 Astra

本分支支持通过 `@ai-sdk/openai` 调用第三方 OpenAI Responses API。提供方 ID 和本地模型名可以自定。MiMo 按实际发给网关的模型 ID 匹配 `gpt-6.3-astra` 和 `gpt-6.3-astra-fast`，也接受带 `openai/` 前缀的名称。先使用包含本功能的构建，再修改配置。

## 已经配置好 Astra 的用户

在现有模型的 `variants` 对象中加入下面这个成员，即可使用本机时钟。保留已有的普通档位、网关地址、凭据和上下文限制。

```json
{
  "persistent": { "astraClock": "local" }
}
```

启用后重启 MiMo。在 TUI 选择模型后，输入 `/persistent` 切换当前会话的持续模式。命令本身不会创建会话或请求模型。首页的选择随第一条消息进入新会话。切换从下一条消息生效，正在运行的任务仍可通过插话或停止操作控制。

再次输入 `/persistent` 会优先恢复本次开启前的有效档位（从隐式 Default 开启时恢复为显式 Default，不改写为侧聊默认固定档位）。重启后或原档位失效时，优先使用模型配置的普通档位，其次是可用的 `medium`，再按目录顺序选择第一个可用的固定档位。没有固定档位时切回显式 Default，避免重新继承 Agent 的持续模式。切换不会改写跨会话保存的偏好。要保存长期偏好，用 `/variants` 或默认快捷键 `Ctrl+T`。已有同名服务端命令时，从命令面板切换持续模式。

如果曾安装会自行改写请求的插件，请检查它是否会在已有 `variants.persistent` 时跳过注入。只让一个实现负责时钟和请求改写。旧版时钟插件需要同时注册两个时钟工具、参数和请求头钩子，包装该提供方的 fetch 并实际标记请求。单独写 `reasoningEffort: "disabled"`、`reasoningEffort: "high"` 或 `mode: "local"` 都不能启用持续模式。无效档位从列表移除，之前保存的失效选择会在发送前提示重新选择。

## 选择时钟和时限

每个模型只配置一种 `persistent`。MiMo 不发送探测请求，也不会在两条协议之间自动切换。

| 线路 | 放入 `variants` 的配置 | 运行方式 |
| --- | --- | --- |
| 支持 `disabled` 的第三方 Responses 网关 | `"persistent": { "astraClock": "local" }` | 本机读时和等待。默认从开始算 24 小时，经过 12 小时后在下一步续期 |
| 同一类网关，单轮最多一小时 | `"persistent": { "astraClock": "local", "astraMaxDurationMs": 3600000 }` | 限制续期、时钟等待和请求重试。到期后不再启动下一步 |
| 还支持 `configuration_update` 与 `additional_tools` 的上述网关 | `"persistent": { "astraClock": "local", "astraConfigurationUpdate": true }` | 实验性稳定前缀。在原位置回放切档和时钟声明，让普通档前缀有机会被缓存复用 |
| 明确支持 [OpenAI 托管持续推理](https://developers.openai.com/api/docs/guides/persistent-reasoning) 的 Responses 线路 | `"persistent": { "astraClock": "hosted" }` | 服务端提供 `clock`，截止参数为 `24h`，省略 `reasoning.effort` |

### 什么时候启用稳定前缀

`astraConfigurationUpdate` 仅适用于本机模式，**默认关闭**。建议只在已验证的提供方、端点和模型上开启。[提示缓存指南](https://developers.openai.com/api/docs/guides/prompt-caching)说明了如何追加推理档位和工具，但[公开 Responses 参数](https://developers.openai.com/api/reference/resources/responses/methods/create)列出的档位没有本机协议使用的 `disabled`。即使网关接受顶层 `disabled`，仍须确认它会在指定位置应用 `configuration_update`，并允许调用 `additional_tools` 中的时钟。

本地回归用同一段历史分别请求普通续聊、标准 Persistent 和稳定前缀。三个请求都保留上一条助手回复。标准模式在顶层改变推理强度和工具列表，稳定前缀保留这两项，在下一条用户消息前插入更新。跨会话比较时，记忆目录等会话信息也可能改变前缀。

评估真实线路时，固定模型、历史、工具和缓存条件，交替测试两种模式，避免一组为另一组预热。核对实际发出的协议、切档是否生效和时钟返回值。把切档后的**首条响应**与后续工具步骤分开统计，比较服务端缓存读取和写入 token、实际费用、首字延迟及错误率。单看 HTTP 200 或长任务中的缓存读取，无法判断切档带来的增益。

- **切档位置**　MiMo 在启动持续模式的用户消息前插入 `configuration_update`，再用 `additional_tools` 声明当前获准的内置时钟。外部同名工具保留在普通工具列表中。时间提醒跟在用户消息后，后续步骤和重试按原位置回放。提醒达到上限时保留切档位置和当前截止时间声明。
- **普通档基准**　MiMo 记录本进程内最近成功的普通主请求在插件和 SDK 处理后的推理强度。相同会话、提供方、端点和模型才会复用。普通请求省略强度时，切档时也省略。MaxMode 只采用获胜候选。失败请求和未发送的选择不会覆盖记录。重启、记录被淘汰或线路变化后使用当前普通配置。
- **连续回合**　同一进程内，紧接着的下一轮 Persistent 会在原位置回放上一轮的切档项、时钟声明和时间项，然后追加新的截止时间声明，前一轮的请求前缀因此保持不变。中间插入普通档或托管回合、重启进程、改写历史或切换线路后，MiMo 会重建这些项。
- **回退条件**　普通档强度不受支持、历史中已有前一轮的时钟调用但其声明无法按原位置回放、无法确认原位置或工具可见性变化时，本轮剩余请求改用顶层 `disabled` 和当前允许的顶层工具。插话撤销的工具不会因下一条插话省略工具设置而重新开放。
- **发送检查**　启用稳定前缀时，`truncation: "auto"` 和 `reasoningMode: "pro"` 会触发发送前错误。已准备的切档请求若遇端点、部署或必要能力变化，MiMo 会停止发送。确认新配置后再发起请求。网关返回 HTTP 400 时会保留原始错误。若错误带有 `input[n].reasoning.effort`，只有索引指向这次请求的切档项且明确拒绝 `disabled` 时才追加线路提示。MiMo 不会换协议重发。

### 时限和托管模式

`astraMaxDurationMs` 仅适用于本机模式，填写正整数毫秒。从主任务第一次进入持续模式开始计时。工具回传、插话、自动压缩和重启都不会重置上限。独立新任务重新计时。`clock_sleep` 与请求/流重试等待（含首次静默重试）均按不超过 60 秒的切片重查真实挂钟，避免系统休眠或时钟跳变后越过截止时间继续派发；当本地上限不可续期时，提醒文本会提示模型在到期前收尾并留下明确交接。时限约束后续调度，已发出的推理请求和正在运行的普通工具可能晚于截止时间返回。需要马上终止时使用会话停止操作。

托管模式使用流式 HTTP 和 `store: false`，请求加密推理内容并关闭自动截断。MiMo 在同一轮中按顺序回传服务端的推理、消息、时钟及函数调用，另附已保存的客户端工具结果。切入托管模式时，已有对话通过 `configuration_update` 在新用户消息前启用时钟。切回普通档时，托管时间项不会进入普通请求。服务端没有确认首个截止时间时，MiMo 会停止，并阻止尚未执行的客户端函数。托管协议处于测试阶段，使用前请确认线路支持。

## 普通模型的回合时限和停止检查

普通回合可以单独启用本地时钟。下面的设置让 `build` 沿用所选模型的推理档位，允许调用 `clock_curr_time` 和 `clock_sleep`，并从本次运行开始限制后续调度。已经发出的请求或已经启动的工具可以在截止后返回。

```json
{
  "agent": {
    "build": {
      "options": { "maxDurationMs": 900000, "enableTaskClock": true }
    }
  }
}
```

`maxDurationMs` 和 `enableTaskClock` 分别生效。只启用时钟时，读时结果只包含当前 UTC 时间。设置可以来自模型的 `options`、代理的 `options` 或 `session.pre` 钩子的输出，后者依次覆盖前者。配置中的 `taskClock` 也是时钟开关。普通回合保持原有消息前缀，Astra Persistent 使用上节的专用配置。

项目可以在 `.mimocode/hooks/` 注册 `session.preStop`，在根会话正常结束前检查交付物。钩子收到 `finalText`、`task_id` 和从零开始的 `iteration`。设置 `output.continue = true` 并填写 `output.reason` 会让模型继续处理该原因，每次运行最多续跑两次。新输入优先。单个停止钩子抛错或超过 5 秒时，MiMo 记录错误并继续处理其余钩子。

## 新增第三方提供方

将以下示例合入 `mimocode.json` 或 `mimocode.jsonc`，用实际的 Responses API 基址替换示例地址，并在启动进程的环境中设置 `TEST_API_KEY`。配置了提供方白名单时也要加入对应的 ID。示例用 `test/alias` 选择模型，请求体里的模型名仍为 `gpt-6.3-astra`。

```json
{
  "provider": {
    "test": {
      "npm": "@ai-sdk/openai",
      "options": {
        "baseURL": "https://gateway.example/v1",
        "apiKey": "{env:TEST_API_KEY}"
      },
      "models": {
        "alias": {
          "id": "gpt-6.3-astra",
          "reasoning": true,
          "tool_call": true,
          "limit": { "context": 1050000, "input": 922000, "output": 128000 },
          "options": { "store": false },
          "variants": {
            "persistent": { "astraClock": "local" }
          }
        }
      }
    }
  }
}
```

示例窗口仅供参考，按网关实际限制填写。需要更早压缩时可以将 `limit.input` 调低到 `272000`。本分支保留用户设置，不会将订阅线路的窗口限制强加给第三方提供方。

```sh
mimo run --model test/alias --variant xhigh "检查项目中最近的改动"
mimo run --model test/alias --variant persistent "运行测试，跟进到测试结束并汇报失败原因"
```

在仓库根目录也可以用 `bun dev run` 代替 `mimo run`，直接试用此分支。持续执行可能产生多次计费请求，实际用量取决于任务和网关。

## 可用档位和运行范围

- 普通请求优先使用已有模型、Agent 和档位配置。没有目录声明的自定义模型提供 `low`、`medium`、`high`、`xhigh`、`max`，默认使用 `medium`。如果目录只提供部分档位或用 `disabled: true` 关闭了某档，自动选择只考虑仍可用的固定档位。没有可用固定档位或目录显式声明空列表时，MiMo 不自动填入推理强度。
- 两种模式都要求实际模型使用 `@ai-sdk/openai` 的 `POST /responses`、推理能力、developer 消息和函数调用。本机模式要求网关接受 `reasoning.effort = "disabled"`。只支持 Chat Completions 的 `@ai-sdk/openai-compatible` 线路不能使用此功能。
- 本机主会话在请求中保留一份完整时间提示，历史前缀不变时最多保留 64 条仅随请求发送的时间项（1 条完整指令加最多 63 条 UTC 更新），更新间隔至少一秒。时间项标明相应步骤的开始时间，重试同一步时复用原提示，以便命中提示缓存。需要实时读数时可调用 `clock_curr_time`。前缀未变时的 12 小时截止时间续期会在尾部追加替换声明。同一进程内连续的 Persistent 回合沿用上一轮的时间项，新一轮的截止时间以替换声明追加在尾部。这些时间项仍不写入消息历史，进程重启后从新一轮重建。历史改写、压缩、达到上限、切换线路或中间插入普通档回合时也会重建提示。模型可按任务目标提前结束，用户给定的更短时限和停止指令优先。固定上限不续期时会提醒提前交接。该预算不保证运行时长，也不会启动后台定时任务。
- 开启 `astraConfigurationUpdate` 时，切档项和时钟工具声明只随请求发送，不写入消息历史或子代理前缀。切回普通档后不再发送这些更新。回退到顶层配置不会重置已保存的截止时间。
- `clock_curr_time` 读取本机时间和截止时间。`clock_sleep` 接受 1 至 43,200,000 毫秒的整数 `duration_ms`，有固定上限时按最多 60 秒的切片重查墙钟并在已超时时立即返回 `deadline`。新输入会唤醒等待，取消会中止等待。工具遵守会话权限和 Agent 工具白名单。可在 `permission` 中将 `clock_sleep` 设为 `"deny"`。
- 内置提示词会引导模型先检查代码和上下文、在结束大任务前自检是否仍有可独立完成并验证的步骤、不在已有权限时将下一步转交用户或自设阻塞门禁、在等待与压缩间保留目标/状态/停止条件/下一次检查点，并在遇到阻塞或固定时限时留下包含已验证进展、阻塞点与剩余步骤的交接。确实需要用户决定且当前请求可调用 `question` 时，模型会收到使用该工具的指引，包括在回合结束时。自定义 Agent 提示词保持原样，计划审批仍由 `plan_exit` 处理。
- 子会话、子代理、`/btw` 侧问、标题、网页辅助请求和 MaxMode 判官不使用主会话时钟，也不会隐式继承 Agent 配置的 `persistent` 档位。MaxMode 只保存胜出候选的托管状态。无状态的 `/v1/chat/completions` 转发服务拒绝两种持续档位。
- 单次只读提问使用 `/btw`。在使用持续档位的会话中，`/fork` 的 **Side chat (full session)** 会复制完整历史，优先选用模型配置的普通档位，再尝试 `medium` 和其他可用固定档位。即使最后一条消息未记录档位，只要当前模型继承了持续模式，也可选择侧聊。没有可用固定档位时隐藏该入口。菜单显示选中的档位，不改全局偏好。首次发送前，在同一台机器的 TUI 重开侧聊会重新校验该档位。发送后按侧聊自己的最新消息恢复。侧聊可继续对话并按会话权限使用工具。**Full session** 保留历史档位，单独计时。命令行可用 `mimo run --continue --fork --variant medium "请解释这段代码"` 显式选择固定档位。

持续任务频繁检索大型工作区时，可按项目配置 [Grep 和 Glob 的搜索范围](search-bounds.md)。搜索限制独立于模型和档位。

## 恢复中断的任务

进程意外退出后，重新打开原会话。若 TUI 提示有可恢复的回合，执行 `/recover`。使用原数据库并以本机 `persistent` 恢复同一轮主任务时，MiMo 会沿用已保存的截止时间，即使模型从未调用过时钟。停机期间时间照常流逝，已到续期点的预算会在恢复时更新。重新打开会话本身不会启动任务，也不会重放中断的等待。

- 工具回传、运行中插话和同一模型自动压缩后的内部续跑沿用本轮预算。任务完成、明确停止或改用普通档位执行后会清除预算。独立的新一轮任务和分叉会话单独计时。
- 本机表 `session_astra_budget` 记录会话、当前用户消息、滚动截止时间和可选的固定上限。动态时间提示不会写入消息历史或子代理前缀。
- 托管模式的本地表 `session_astra_response` 在当前轮保留路线摘要和服务端原始输出，包括加密推理内容。恢复要求同一会话、回合、提供方、模型和 Responses 地址。压缩后会将原 `reasoning_deadline` 恢复在续跑用户消息之前。会话完成、明确停止或切回普通档后清理托管记录。分叉不会复制这些记录。
- 通过桌面端从另一台设备导入会话时，原设备的持续模式截止时间和托管响应记录不会随会话迁移。选择覆盖时，本机会清除被替换会话及其子会话的旧恢复记录。选择保留时，本机的恢复记录不变。
- 托管模式到期时，MiMo 会保留已收到的部分回答和工具结果。迟交工具结果导致的 HTTP 400 会显示原始错误。已到期的回合不能通过 `/recover` 自动续期。核对已完成的操作后，发一条新的用户消息继续，避免重复执行有副作用的操作。
- 回退到只支持本机时钟的旧构建前，先停止活动任务，移除 `astraMaxDurationMs` 并改回受支持的本机配置或固定档。旧版本不会执行新时限。恢复旧插件前移除内置 `persistent` 配置。不要手工删除迁移记录。

## 订阅线路和附件

MiMo 的默认 OpenAI OAuth 路线使用 Codex Responses。OpenCode [按订阅区分模型能力](https://github.com/anomalyco/opencode/pull/70811) 的目录分别列出 `openai-codex` 和 `openai-chatgpt`。本分支保留现有模型目录和自定义提供方配置。使用订阅登录时，请将默认 OpenAI 线路与第三方网关配置分开。

本地测试中，`@ai-sdk/openai` 3.0.113 的 Responses 适配器能把文本、JPEG、PNG、GIF、WebP 和 PDF 转为请求内容。虽然 Codex 目录列出了音频，适配器在发送前就会拒绝音频文件。该测试只验证请求转换，账号权限和服务端接受的格式仍取决于实际线路。

工具附件、直接上传的用户媒体和大型工具输出保存在数据目录的 `attachments` 中，相同内容只存一份。请求和导出按需读取原始内容。托管模式识别内容相同的内联结果与存储引用。编辑内容会使对应的原始回放失效。

- 备份时请同时保留数据库和附件目录。即使 `MIMOCODE_DB` 指向其他位置，附件也保存在数据目录中。若要保留升级前的副本，请先备份再启动新版。`mimo debug paths` 也会打开数据库。
- 迁移单个会话时，请在附件仍可读取的设备上用新版 `mimo export` 导出。旧版可能只保留本机引用。新版导出文件会包含可用的原始附件，分享前请检查内容。

## 排查运行问题

- 先核对正在运行的构建和会话档位。旧版插件的工具叫 `astra_clock_now`、`astra_clock_sleep`，实际调用 `clock_curr_time` 或 `clock_sleep` 并返回截止时间可验证本机时钟。没有调用时钟的任务也能使用持续模式。
- 本机模式下，网关的 HTTP 400 主错误明确拒绝 `reasoning.effort = "disabled"` 时，MiMo 在原始错误后追加线路提示，保留所选档位。提示兼容 JSON、转义引号和常见 SDK 包装。其他参数、相似值和回显的输入不会触发提示。检查当前 Responses 路由是否支持该值，需要临时继续时可用 `/variants` 手动选择固定档位。
- 第三方网关在 HTTP 200 SSE 流（`error` 或 `response.failed`）中报告 `gateway_concurrency_limit` 时，MiMo 按限流策略退避。优先检查完整错误码，缺码时接受以该码开头的主错误和常见空码包装。相似码、其他错误引用的限流原文不会触发这项重试。账号额度耗尽会停止重试。退避或休眠后超过 `astraMaxDurationMs` 或托管截止时间时，MiMo 停止派发。
- 本机持续模式收到网关的明确断流消息 `Upstream HTTP/2 stream failed` 时，MiMo 按网络故障处理。输出前使用请求重试预算，输出后仅在可以安全重放时重试。固定截止时间和取消操作始终生效。普通 HTTP 响应、模型错误以及输入中引用的断流消息仍按原错误处理。
- 本地预检提示当前请求过大时，先检查 `compaction.max_context` 和可用窗口。压缩仅能移除可丢弃的历史。当前任务、系统指令和工具描述仍超限时，缩小本轮输入、关掉不用的工具，或在确认线路容量后调整窗口。时钟续期不会扩大上下文。

## 实现参考

本实现参考 OpenCode 的 [Astra 档位](https://github.com/anomalyco/opencode/pull/70452)、[会话指令](https://github.com/anomalyco/opencode/pull/70814)、[预算和提醒](https://github.com/anomalyco/opencode/pull/70824)、[专用提示词](https://github.com/anomalyco/opencode/pull/70836)、[输入窗口策略](https://github.com/anomalyco/opencode/pull/70839) 和 [交互式决策](https://github.com/anomalyco/opencode/pull/71301)，以及 Codex 源码 `9596d6e4` 的 `codex-rs/core/src/session/time_reminder.rs` 和 `codex-rs/core/src/context/world_state/persistent_mode.rs`。

快捷切换和侧聊档位选择参考 [Codex 0.178.0](https://github.com/openai/codex/releases/tag/rust-v0.178.0) 和 [Codex 侧聊修复](https://github.com/openai/codex/pull/67983)。自动档位选择参考 [OpenCode 的网关能力限制](https://github.com/anomalyco/opencode/pull/71756)。持续执行提示词强化参考 [OpenCode PR #72693](https://github.com/anomalyco/opencode/pull/72693) 与 [OpenAI GPT-6 Astra 指南](https://developers.openai.com/api/docs/guides/latest-model/gpt-6-astra)。流式 `gateway_concurrency_limit` 限流分类与固定上限 60 秒挂钟重查参考同类时钟插件（Task Clock 0.5.1/0.5.2）的实践。

跨 Responses 提供方的档位处理参考 [OpenCode PR #74258](https://github.com/anomalyco/opencode/pull/74258)。可选的稳定切档实现遵循官方的 [会话内推理档更新](https://developers.openai.com/api/docs/guides/reasoning#change-reasoning-mid-conversation)、[提示缓存](https://developers.openai.com/api/docs/guides/prompt-caching) 和 [在指定位置添加工具](https://developers.openai.com/api/docs/guides/tools-tool-search#add-tools-at-a-specific-point-in-the-input)：保持请求级基准，将更新按原位置回放，不把 resume 或缓存 key 当作命中保证。

2026-12-29 对照 Codex `cfbdbdcc` 与 OpenCode `83aea184` 复核。连续回合的原位回放对应 Codex 把切档项和时间提示留在历史中、OpenCode 持久化提醒的做法，也符合官方"手动管理历史时按原位置回放更新"的要求。本分支仍只在进程内保留这些项。以下几项未采用。Codex [#68967](https://github.com/openai/codex/pull/68967) 的 `persistent_cost_budget` 依赖官方模型目录的计价字段，第三方网关没有这些字段。Codex [#68979](https://github.com/openai/codex/pull/68979) 让新会话以首个请求为基准。本分支在稳定前缀模式下仍以普通档作为顶层基准，切回同一普通档时可复用切档位置之前的前缀。OpenCode [#76788](https://github.com/anomalyco/opencode/pull/76788) 的原位工具更新是实验性的通用功能，不属于 Astra 范围。托管模式目前只回放当前轮的服务端输出。

在 `packages/cli` 下执行 `bun test --timeout 120000 ./test/session/astra.test.ts ./test/session/astra-hosted.test.ts` 可用本机 Responses 测试服务验证两种协议、工具可见性、插话、停止、跨进程恢复、自动压缩和会话隔离，无需外部 API 密钥。环回测试可比较实际请求前缀，线上缓存命中率仍需依据服务端用量统计。

## DC-PROVIDER-002 — GPT-6.3 Astra on Responses providers

本节保留原登记号，供 Astra 分支合并和升级时核对。通用启动保护归 [FC-058](fork-capabilities.md#fc-058--never-ask-scope-and-launch-confirmation)，多进程会话归属归 [DC-SESSION-001](dev-compat-overrides.md#dc-session-001--one-live-process-drives-a-session)。

Match the API ID on `@ai-sdk/openai`. Keep the
selected harness and custom Agent instructions. Supply the five ordinary efforts
when catalog levels are absent. Prefer medium among available fixed efforts
before user overrides. An explicitly empty catalog suppresses automatic effort.

Validate the reserved Astra variant both in the catalog and before dispatch.
Keep a disabled-only legacy entry only with the clock plugin's tools, hooks,
custom transport and request marker. Reject stale selections before sending.
Only `variants.persistent.astraClock = "local"` opts into local Persistent.
`astraConfigurationUpdate` is an optional boolean accepted only in that mode.
When enabled, reject `truncation: "auto"` and `reasoningMode: "pro"` after
parameter hooks and before dispatch. Preserve ordinary top-level tools, including
external tools that share a clock name. Capture the SDK's ordinary effort or
its omission after parameter hooks. Keep up to 512 accepted step records in
memory. Only a successful main step or winning MaxMode candidate can supply
the baseline for the same route. Use current ordinary options when the record
is unavailable or the endpoint or deployment changed. Recheck prepared updates
before sending. Only recognize fixed efforts from `astraEfforts`.
Insert `configuration_update(effort=disabled)` and `additional_tools` for visible
clock functions **before the initiating user message**, independently of time
reminders. Replay them in place on live continuations and retries. Keep the
anchor and the current deadline declaration when evicting old reminders.
An immediately following local Persistent turn of the same main session in the
same process replays the previous request's update, clock declaration and time
items in place when route and history still match. Any mismatch rebuilds them
for that turn. Use top-level `disabled` and the currently allowed clock
functions for the rest of the turn if a fixed effort is unsupported, an earlier
turn has clock calls whose declaration cannot be replayed, hard recovery or
rewritten history loses the original position, or tool visibility changes. Never send the internal marker or restore a denied tool.
Never silently change wire shape after a gateway rejection; the default remains
the legacy request. The pinned SDK filters `disabled`, so the fetch adapter
restores that effort inside the selected model call when no configuration
update owns it. Recheck this adapter when upgrading the SDK.
The main loop owns the budget and two permission-checked function tools.
Include them in preflight and live MaxMode candidates. Keep temporary tools and
reminders out of frozen Actor prefixes, title generation and auxiliary requests.
Child sessions, subagents and `/btw` side queries never implicitly inherit an
agent-configured Persistent variant. The stateless proxy cannot execute this
variant. For a live local request, the session processor explains explicit HTTP
400 rejections of `reasoning.effort="disabled"` after retry handling. Read the
primary diagnostic, check every enclosing parameter and ignore echoed input.
Match indexed rejections against the final position in the failed attempt.
Preserve the gateway error and the user's variant. Streamed Responses frames
(`error` and `response.failed`) with an exact `gateway_concurrency_limit` code
use the rate-limit budget within the active turn cutoff. Accept a leading code
in text only when the code is missing or a placeholder. Quota errors take priority.
For local Persistent only, route an explicit `Upstream HTTP/2 stream failed`
diagnostic through transport recovery, including the SDK's synthetic 500 on
early SSE failure. Preserve request and candidate budgets, replay safety and
the turn cutoff. Exclude auxiliary calls and judges.

Recover the deadline from `session_astra_budget` only for the same interrupted
main turn. Transfer its parent on committed internal continuations, including
automatic compaction on the same model. Clear it on completion, explicit stop
or exit from local Persistent. The optional `astraMaxDurationMs` bounds renewal,
sleep and retry waits (including silent retries), rechecking fixed wall-clock
deadlines in `<= 60s` slices so OS suspend cannot overshoot. Keep up to 64
prompt-only step start times while the request prefix is stable, appending 12h
deadline renewals and the next consecutive turn's deadline at the tail without
wiping the cached prefix. Keep that carried state process-local, bounded to 512
sessions, and drop it on an ordinary or hosted main step. Include
non-renewing handoff guidance on fixed caps. Keep clock ticks out of durable
messages.

Only `astraClock = "hosted"` enables the experimental Responses deadline and
hosted clock. Keep `store: false`, encrypted reasoning and ordered raw output.
Replay `session_astra_response` only for the owning turn and route, restoring
the original `reasoning_deadline` before the continuation user turn after local
compaction. Commit the winning MaxMode draw before executing tools. A deadline
error preserves partial content and completed tool results without automatic
renewal.

Compare tool attachment bytes and large tool output across hydration and writeback.
Equivalent content preserves hosted replay. An edit invalidates replay of the
original call and retains the deadline. Check transform and writeback in
`test/session/attachment-blob.test.ts` and `test/session/astra-hosted.test.ts`.

Desktop imports keep both recovery tables local to the device. When the
user replaces a session, `src/migration/merge.ts` clears its old clock and
hosted responses, including those of replaced descendants. Kept sessions
retain their state. New and replaced sessions receive the transcript without
the source device's recovery records. See `test/migration/merge.test.ts`
under `packages/cli` and DC-SESSION-001 for process ownership.

Ordinary forks inherit the selection with independent timing. A side chat
uses the configured ordinary effort when available, even when the parent
inherits Persistent. Revalidate the effort before the first side-chat turn.
The TUI `/persistent` toggle remembers the previous selection per session and
model without writing the shared preference (FC-030), restoring explicit
Default (`""`) when toggled on from implicit Default. Exercise these paths
in `test/cli/tui/variant-resume.test.tsx` and `test/cli/tui/model.test.ts`.
Only add the built-in decision guidance when the request exposes `question`.
Keep custom prompts intact and reserve `plan_exit` for plan approval.

Verify wire behavior, question visibility, process restart and shared-SDK isolation in
`test/session/astra.test.ts` and `test/session/astra-hosted.test.ts`,
developer routing in `test/session/llm.test.ts`,
and proxy rejection in `test/llm-server/streaming.test.ts` under `packages/cli`.
