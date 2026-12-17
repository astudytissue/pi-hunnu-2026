# 实践 06 需求分析：会话文件清单 `/session-files`

- 小组：第 6 组
- 小组仓库：<https://github.com/astudytissue/pi-hunnu-2026>
- 课程版 Pi 基线提交：`c3cc91632d0a1950fb122605b190233f2aa0006e`（分支 `main`，CLI 版本 1.5.2）
- 状态：小组确认方案，实践 06 需求定稿；原型实现见分支 `feat/session-files-zhoujiahao`

## 一、现状分析

| 用户想完成什么 | 原版如何操作，实际结果是什么 | 哪些需求还无法完成，遇到了什么问题 |
|---|---|---|
| 在一次编码会话结束后，快速确认 Pi 在本会话中读过、改过、写过哪些文件，以便复核改动范围 | 输入 `/session`，输出会话文件、消息数量、工具调用总数、token 与费用等统计，不含文件名。源码位于 `packages/coding-agent/src/modes/interactive/interactive-mode.ts` 的 `handleSessionCommand()`（6884 行起），`getSessionStats()` 只汇总计数 | 无法直接看出“本会话涉及了哪些文件”；只能滚动聊天记录手工整理，会话越长越难核对 |
| 复核完整操作记录 | 输入 `/export` 导出完整会话（HTML 或 JSONL），信息完整但篇幅很长，需要人工在长文本中逐条查找 `toolCall` / `toolResult` | 没有一个面向当前会话分支的简短文件清单，导出后仍需手工整理 |
| 了解当前工作区哪些文件被改动 | 在终端执行 `git status` / `git diff --stat`，只能看到工作树中未提交的改动；看不到仅被读取的文件，也不适用于非 Git 目录 | 无法按会话归属统计 read / edit / write 调用次数，非 Git 目录完全没有替代手段 |

核对说明：上述三项均在课程版源码与文档中确认——`/session` 的 `handleSessionCommand()` 不输出文件路径；`/export` 导出整个会话文件；内置命令列表（`packages/coding-agent/docs/slash-commands.md`）中没有按文件汇总会话操作对应的命令；扩展文档中可通过 `ctx.sessionManager.getBranch()` 读取当前分支会话条目，具备实现该功能所需的接口。

## 二、谁在什么场景下需要什么结果

- 目标用户：完成一次较长编码或阅读任务的 Pi 使用者。
- 场景：用户让 Pi 阅读多个文件并修改其中几个文件，完成后想快速知道本会话涉及的完整文件清单及每种操作次数，以便复核改动范围。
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

后续分工思路（实践 07 再按任务 Issue 细化）：功能开发可拆为三块——扩展实现与边界处理；正常、边界用例的独立验证；原有功能回归与运行说明。实践 07 时由组长在小组仓库按这三块建立任务 Issue 并指派负责人，每块均要求留下可复核的验证记录；实现完成后由非作者本人执行交叉评审。

## 四、验收条件

1. **正常使用**：在新会话中让 Pi 成功读取 `demo.txt`，再用 `edit` 修改它；运行 `/session-files` 后应出现 `demo.txt — read×1, edit×1`，且列表只包含当前会话分支中的成功操作。
2. **边界情况**：在只有普通对话、没有工具调用的空会话中运行 `/session-files`，应显示 `No successful read/edit/write file operations in this session branch.`；对不存在的文件发起失败的 `read` 或失败的 `edit` 不得计入清单，仍显示上述空会话提示。
3. **回归验证**：在同一会话中先运行 `/session`，应仍显示原有的会话文件、消息数、工具调用数与 token/费用统计；随后运行 `/session-files`，会话消息数量与费用统计不变，`/export` 仍能导出完整会话，且工作区文件未被修改。
