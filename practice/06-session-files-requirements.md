# 实践 06 需求分析草案：会话文件清单 `/session-files`

- 状态：小组候选方案，已有原型和验证记录，待组内确认
- 课程版 Pi 基线提交：`c3cc91632d0a1950fb122605b190233f2aa0006e`（CLI 版本 1.5.2）

## 一、现状分析

| 用户想完成什么 | 原版如何操作，实际结果是什么 | 哪些需求还无法完成 |
|---|---|---|
| 在一次编码会话结束后，快速确认 Pi 在本会话中读过、改过、写过哪些文件，以便复核改动范围 | `/session` 只显示会话文件、消息数量、工具调用总数、token 与费用等统计，不显示文件名；`/session` 源码在 `packages/coding-agent/src/modes/interactive/interactive-mode.ts` 的 `handleSessionCommand()` | 无法直接看出“本会话涉及了哪些文件”；只能靠滚动聊天记录手工整理 |
| 复核完整操作记录 | `/export` 导出完整会话，信息完整但很长；需要人工在长文本中查找工具调用 | 没有一个面向当前会话分支的简短文件清单 |
| 了解当前工作区哪些文件被改动 | `git status` / `git diff --stat` 只能看工作树改动，无法看出哪些文件只是被读取，也不适用于非 Git 目录 | 无法按会话归属统计 read/edit/write 调用 |

## 二、谁在什么场景下需要什么结果

- 目标用户：完成一次较长编码或阅读任务的 Pi 使用者。
- 场景：用户让 Pi 阅读多个文件并修改其中几个文件，完成后想快速知道本会话涉及的完整文件清单及每种操作次数。
- 触发方式：在 Pi 交互界面输入 `/session-files`。
- 用户会看到：
  - 有匹配操作时：`Files touched in this session branch (N):`，随后每行 `路径 — read×次数, edit×次数, write×次数`；路径相对当前 cwd 显示，cwd 外路径显示绝对路径。
  - 没有匹配操作时：`No successful read/edit/write file operations in this session branch.`
- 交付范围：
  - 仅统计**当前会话分支**中 `read`、`edit`、`write` 三类工具调用，且只统计有对应成功 `toolResult`（`isError=false`）的调用；
  - 按规范化文件路径汇总每类操作的次数；
  - 命令本身只读：不调用模型、不追加会话记录、不写磁盘文件。
- 不在本次范围：`bash` 等 shell 工具间接产生的文件操作、`grep`/`find`/`ls` 等只读工具的路径、跨会话聚合、文件内容或 diff 展示、失败调用的失败原因展示。

## 三、初步实现思路

采用 Pi 的扩展接口实现，不改课程版核心代码：

- 新增项目级扩展 `.pi/extensions/session-files.ts`；
- 使用 `pi.registerCommand("session-files", ...)` 注册斜杠命令；
- 通过 `ctx.sessionManager.getBranch()` 读取当前分支的会话条目，扫描 assistant 消息中的 `toolCall` 块，记录 `read`/`edit`/`write` 的 `toolCallId` 与目标路径；
- 扫描 `toolResult` 消息，记录 `isError=false` 的 `toolCallId`；只有成功的调用才进入统计；
- 使用 `path.resolve(cwd, rawPath)` 规范化后按文件汇总，用 `path.relative` 显示路径；
- 用 `ctx.ui.notify` 显示结果；
- 该扩展只读取会话和 UI 状态，不注册新工具，不发送模型请求，也不修改会话。

## 四、验收条件

1. **正常使用**：在新会话中让 Pi 成功读取 `demo.txt`，再用 `edit` 修改它；运行 `/session-files` 后应出现 `demo.txt — read×1, edit×1`，且列表只包含当前会话分支中的文件。
2. **边界情况**：在一个只有普通对话、没有工具调用的空会话中运行 `/session-files`，应显示 `No successful read/edit/write file operations in this session branch.`；对不存在的文件发起失败的 `read` 或失败的 `edit` 不得计入清单。
3. **回归验证**：`/session` 仍正常显示原有会话统计；`/export` 和 `/help` 对应的核心代码未被本次改动修改（diff 只包含扩展文件和文档），执行 `/session-files` 不新增模型请求日志，也不改变工作区文件。
