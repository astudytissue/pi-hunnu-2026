# 实践 08 集成验收记录：`/session-files` 扩展（第 6 组）

- 验收人：杜勇毅（`maplen1ght`，组长，非主要实现者）
- 主要实现者：周家浩（`zj818136`，实现 PR #1）
- 验收日期：2026-12-19
- 需求：<https://github.com/astudytissue/pi-hunnu-2026/issues/2>
- 关键 PR：<https://github.com/astudytissue/pi-hunnu-2026/pull/1>

## 一、固定版本

| 项 | 值 |
|---|---|
| 课程版基线提交 | `c3cc91632d0a1950fb122605b190233f2aa0006e` |
| 功能合入提交 | `babee3bd6e1fb683a14cdc15e57f485a2975af34`（PR #1 合并到 `main`） |
| 交付 tag | `v1-session-files` → `e0056d8d62fba8d4255a4568ed50234e0659c611`（含 README 运行说明的 `main` 提交） |
| 功能扩展 | `.pi/extensions/session-files.ts`（99 行新文件，未改核心源码） |

对比 `c3cc91632` 与交付 tag：差异仅为新增扩展、需求/验证文档、README 运行说明和 5 张验证截图，核心源码无改动。

## 二、复验环境与检出

- 环境：Windows，Node.js v24.18.0，npm 11.16.0，Pi 1.5.2
- 交付版**新检出目录**：`git clone https://github.com/astudytissue/pi-hunnu-2026.git` → `git checkout v1-session-files`
- 原版**新检出目录**：同一仓库 `git checkout c3cc91632d0a1950fb122605b190233f2aa0006e`
- 两个目录都执行 `npm install --ignore-scripts` 与 `npm run build`（`npm run build:offline` 首次因 `packages/ai` 模型目录数据未生成而报错，按仓库脚本用完整 `npm run build` 生成后完成构建；构建输出 `Built packages\coding-agent\dist\bundle (84 files, 9.4 MiB)`）

> 说明：本次复验通过课程版 Pi 的 RPC 模式（`node packages/coding-agent/dist/cli.js --mode rpc --approve --session-dir <目录>`）驱动，由脚本发送提示与斜杠命令并读取 `extension_ui_request(notify)` 事件；`/session` 用 `get_session_stats`、`/export` 用 `export_html` 验证。命令、输入与实际输出如下。

## 三、三类用例

### 1. 正常使用：同一操作和输入对比原版与交付版

准备文件（两个目录各自）：`demo.txt` 内容为 `old value`。

提示词（两版相同）：

```text
请先用 read 工具读取当前目录的 demo.txt，再用 edit 工具把 old 改成 new。只修改这个文件，完成后回复完成。
```

随后输入：

```text
/session-files
```

| 版本 | 实际结果 |
|---|---|
| 原版 `c3cc91632` | 扩展命令列表（`get_commands`）中没有 `session-files`。输入 `/session-files` 后被当作普通提示交给模型，模型在回复中说明没有该命令，转而用 shell 列出会话目录（21 条消息），**无法得到当前会话的文件清单** |
| 交付版 `v1-session-files` | `get_commands` 中出现 `session-files`；提示执行后 `demo.txt` 变为 `new value`；输入 `/session-files` 返回事件通知：<br>`Files touched in this session branch (1):`<br>`demo.txt — read×1, edit×1` |

### 2. 边界情况（交付版）

| 用例 | 操作/输入 | 实际输出 | 结论 |
|---|---|---|---|
| 空会话 | 新建会话（无任何工具调用）后直接输入 `/session-files` | `No successful read/edit/write file operations in this session branch.` | 与预期一致 |
| 失败调用（缺文件） | 让 Pi 用 `read` 读取不存在的 `missing-demo.txt`，工具结果 `isError=true`，随后输入 `/session-files` | 仍为 `No successful read/edit/write file operations in this session branch.`，失败调用未计入 | 与预期一致 |

### 3. 回归验证（交付版）

在同一会话中先成功 `read`+`edit` `demo.txt`，再运行 `/session-files`：

| 检查 | 运行 `/session-files` 前 | 运行后 | 结论 |
|---|---|---|---|
| 会话统计（`get_session_stats`） | Messages 7（User 1 / Assistant 3）、Tools 2 calls / 2 results、Tokens 16,687、Cost $0.001839、消息数 7 | 完全一致（消息数仍 7） | 无变化 |
| 工作区（`git status --short`） | `?? demo.txt`（测试临时文件） | `?? demo.txt` | 命令未改工作区文件 |
| `/export`（RPC `export_html`） | — | 成功导出 HTML 文件，大小 346,332 字节，随后已删除 | 原功能可用 |

## 四、结论

- 交付版在新检出目录按 README 步骤安装、构建、启动后，`/session-files` 扩展正常加载并工作；
- 正常使用结果与需求一致；原版无等价能力；空会话与失败调用边界符合预期；`/session`、工作区、`/export` 回归正常；
- **验收通过**。

## 五、本次交付包含的文件

- `.pi/extensions/session-files.ts`：`/session-files` 扩展实现
- `practice/06-session-files-requirements.md`：需求分析
- `practice/07-session-files-verification.md` 与 `practice/07-session-files/`：实现阶段验证记录与截图
- `README.md` 末节「小组交付：`/session-files` 扩展（第 6 组）」：环境、安装、启动、扩展加载、示例输入与预期结果
