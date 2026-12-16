# 实践 07 验证记录：`/session-files` 扩展（草案）

- 分支：`feat/session-files-zhoujiahao`
- 课程版基线：`c3cc91632d0a1950fb122605b190233f2aa0006e`
- 验证环境：Windows 11、Node.js v24.16.0、本地构建的 Pi 1.5.2
- 启动命令：

```powershell
node .\packages\coding-agent\dist\cli.js --tui-mode regular --model deepseek/deepseek-v4-pro
```

## 1. 扩展加载

在已信任的项目目录启动后，启动信息 `[Extensions]` 中出现 `session-files.ts`。

![session-files extension loaded](07-session-files/session-files-start.png)

## 2. 正常使用

在一个新会话中要求 Pi：

> 请先用 read 工具读取当前目录的 demo.txt，再用 edit 工具把 old 改为 new。只修改这个文件，完成后回复完成。

`read demo.txt` 和 `edit demo.txt` 都成功执行后，运行 `/session-files`，输出为：

```text
Files touched in this session branch (1):
demo.txt — read×1, edit×1
```

![normal use](07-session-files/session-files-normal.png)

验证后临时文件 `demo.txt` 从 `old value` 变为 `new value`；该临时文件不纳入提交。

## 3. 边界情况

### 3.1 空会话

在没有任何工具调用的会话中运行 `/session-files`：

```text
No successful read/edit/write file operations in this session branch.
```

![empty session](07-session-files/session-files-empty.png)

### 3.2 失败的工具调用

用 `read` 读取一个不存在的文件，Pi 记录读取失败；随后再次运行 `/session-files`，失败调用没有被计入，仍输出空会话提示：

```text
No successful read/edit/write file operations in this session branch.
```

![failed read not counted](07-session-files/session-files-failed.png)

## 4. 回归验证

- `/session` 仍按原行为显示会话统计（见截图）。
- 本次改动只新增 `.pi/extensions/session-files.ts` 和 `practice/` 文档，核心源码（包括 `/export`、`/help` 的代码）没有修改。
- `session-files.ts` 只读取会话分支和 UI 状态，不注册新工具、不发送模型请求，也不写入文件。

![existing session command still works](07-session-files/session-command.png)

## 5. 已知边界

- 只统计当前会话分支中直接成功的 `read`、`edit`、`write` 调用；
- 不统计 `bash`、`grep`、`find`、`ls` 等其他工具，也不统计 `codemode` 等工具内部的嵌套操作；
- 不展示文件内容、diff、失败原因，也不跨会话聚合。
