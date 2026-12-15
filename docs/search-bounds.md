# 限制 Grep 和 Glob 的搜索范围

本分支沿用 `dev/compat` 的 `ripgrep.bounds`。它控制内置 `grep` 和 `glob` 可以从哪些目录开始递归，以及遍历时跳过哪些目录。已有的 `ripgrep.threads` 和 `ripgrep.timeout` 继续限制单个进程的线程数和运行时间。省略 `bounds` 时保留原有搜索行为。

## 配置示例

先安装支持这项配置的版本。如果只想限制当前项目，可将所需字段合入项目的 `.mimocode/mimocode.jsonc`。示例路径相对 Git 工作树根目录解析。非 Git 项目使用实例启动目录。也可以在各台机器的配置里写本机绝对路径。

```json
{
  "ripgrep": {
    "threads": 2,
    "timeout": 30000,
    "bounds": {
      "roots": [
        { "path": "shared" },
        { "path": "shared/work", "minDepth": 0, "filter": "root" },
        { "path": "shared/jobs", "minDepth": 2, "filter": "always" },
        { "path": "modules", "minDepth": 1, "filter": "always" },
        { "path": "modules/assets" }
      ],
      "exact": ["temp"],
      "excludeDirs": [".git", "node_modules", "cache", "dist"]
    }
  }
}
```

| 搜索目标 | 结果 |
| --- | --- |
| `.` 或 `shared` | 拒绝从受管树上方或只允许具名文件的根开始遍历 |
| `shared/export` 加 `include: "example.txt"` | 拒绝目录搜索。可将 Grep 的 `path` 直接设为已有文件 `shared/export/example.txt` |
| `shared/work` | 要求 Grep 的 `include` 或 Glob 的 `pattern` 指定范围，例如 `*.ts`、`*.{ts,tsx}`、`**/example.txt` 或 `src/**/*`。单独的 `*`、`**/*` 和否定模式均不够 |
| `shared/work/src` | 可直接检索，跳过配置的目录名 |
| `shared/jobs/one` | 只深入一层，拒绝遍历 |
| `shared/jobs/one/results` | 已深入两层，仍需正向文件过滤 |
| `modules/assets` 和其下目录 | 仅允许 Grep 指定已有普通文件 |
| `temp` | 拒绝从该目录开始，可检索 `temp/small` |

- `roots` 中最接近目标的规则生效。同一路径重复配置时须同时满足。省略 `minDepth` 只允许 Grep 指定普通文件。设置为零允许从该根开始。受管根的上层目录也会被拒绝，避免从上层搜索时进入受管树。
- `filter: "root"` 只在该规则根部要求过滤。`"always"` 要求每一层都过滤。Grep 的内容正则表达式不能代替文件过滤。
- `exact` 只限制搜索的起始目录。`excludeDirs` 按目录名匹配，忽略大小写，既拒绝从命中目录及其后代开始搜索，也让 ripgrep 在遍历时跳过这些目录。不要填路径或通配符。
- 启用后先验证目标存在，目录须同时通过输入路径和物理路径检查。Windows 可使用本机绝对盘符路径和普通相对路径，拒绝 UNC、相对盘符和缺少盘符的根路径。工具按核准的物理路径检查外部目录权限并调用 ripgrep。
- 这些规则只限制内置搜索的资源开销。文件读取、Shell、外部插件、自行调用的搜索程序和文件选择器各有独立行为。请保留原有权限和脚本中的文件数、字节数等限制。

## 从项目插件迁移

1. 先更新程序。在独立配置里填入项目的受管根、允许的子目录和缓存目录。只在需要限制的环境中启用，避免将机器路径提交到共享项目。
2. 在隔离副本中停用旧搜索插件和配套热加载脚本。用上表的典型请求、真实链接和跨目录检索核对结果。确认拒绝时模型能看到 `ripgrep.bounds`，允许的检索仍走原有审批。
3. 旧版本和在途会话仍依赖原插件时，保留这两份文件。插件先于工具执行，保留期间两套规则都可能生效。等所有使用该项目的进程都已升级并加载相应规则，再一起退役旧插件和热加载脚本。回退时先恢复旧规则，再移除配置。

在 `packages/cli` 运行以下测试可覆盖实际文件系统和本地模拟模型的工具调用。

```sh
bun test test/tool/search-bounds.test.ts test/tool/grep.test.ts test/tool/glob.test.ts test/session/search-bounds.test.ts
```

在同一目录运行 `bun test test/session/astra.test.ts`，可用本地 Responses 服务验证 [Astra 的 `persistent` 档位](gpt-6.3-astra.md)。测试会先让 Glob 搜索受限目录，再让 Grep 指定文件，检查同一轮的每次请求都保留 `clock_sleep` 工具和 `reasoning.effort = "disabled"`。
