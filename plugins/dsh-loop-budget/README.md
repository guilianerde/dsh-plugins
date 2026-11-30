# dsh-loop-budget

长任务里，某一轮常常在事实已经确认后继续探索、重复验证，直到把上下文和时间耗光。这个插件在**一轮的花费越过阈值时**注入一条模型可见的提醒，告诉模型该收敛了。

它**只提醒**：从不拒绝工具调用，也从不结束一轮。一轮的结束仍然来自模型不再调工具、工具自身宣布结束，或用户取消。

## 安装

要求 DSH `>=0.2.3-alpha.1`。

在 DSH Desktop「插件」页 →「添加插件」中填入：

```text
github:guilianerde/dsh-plugins#main&path:/plugins/dsh-loop-budget
```

命令行（macOS / Linux）：

```bash
dsh plugin --profile desktop add \
  'github:guilianerde/dsh-plugins#main&path:/plugins/dsh-loop-budget'
```

Windows 上 `dsh` 是 `.cmd` 包装，`&` 会被 cmd.exe 截断，单引号无效，必须用双引号：

```bat
dsh plugin --profile desktop add "github:guilianerde/dsh-plugins#main&path:/plugins/dsh-loop-budget"
```

本地开发可直接链接：

```bash
dsh plugin --profile desktop add link:/path/to/dsh-plugins/plugins/dsh-loop-budget
```

## 配置

三个阈值都是**按轮次**的计数器值，达到即注入一次提醒，每轮每层只注入一次。`0` 关闭对应计数器。

| 字段 | 默认 | 含义 |
|---|---|---|
| `warnStepLimit` | `40` | 一轮打开多少步后注入一次步数提醒 |
| `warnToolCallLimit` | `60` | 一轮内多少次模型直接工具调用后注入一次调用提醒 |
| `warnToolFailureLimit` | `6` | 同一工具名连续失败多少次后注入一次提醒 |
| `maxWarningsPerTurn` | `3` | 一轮内最多注入几条提醒 |

在 profile 的 `cordis.patch.yml` 中覆盖：

```yaml
- id: loop-budget
  config:
    warnStepLimit: 120
    warnToolCallLimit: 200
    warnToolFailureLimit: 12
```

超过 `maxWarningsPerTurn` 之后再跨的阈值由 Host 记日志而不注入，避免一轮触发所有计数器时把提醒堆进上下文。

## 它提醒什么

三种提醒共用一个框架，各自点名跨过的计数器：

```markdown
<system-reminder>
Loop warning: this turn is spending more than a task of this size usually needs.
steps opened in this turn: 40 (threshold 40)
Stop expanding the investigation and do not re-verify a fact that is already established.
Do not keep calling tools reflexively. Use what you already gathered to take a different next step. If the goal is unreachable or the scope is unclear, say so and hand control back to the user.
</system-reminder>
```

## 原理

- **步数取自循环记录的步号**，轮内的压缩检查点不会重置它
- **工具调用与失败在工具流水线上计数**，只有模型直接发起的调用算数（`run_code` 内部的嵌套调用属于那一次直接尝试）
- **计数器只增不减**，新的一轮从零开始
- **计数器是进程内遥测**，不进会话日志；恢复的会话从零开始

它挂在三个公开扩展点上：`agent/pre-step`（步数提醒）、`tools/pre-execute`（计数）、`tools/post-execute`（调用/失败提醒）。不修改任何核心代码。

## 已知限制

- **提醒无法结束一轮**——忽略提醒的模型会继续消耗。真正的止损来自部署自身的停止手段、上下文预算与用户取消。
- **按精确工具名的连续计数**——在两个不同失败工具间交替、或改变参数的模型不会触发该阈值。
- **没有墙钟或 token 预算**——只统计步数、调用与失败。
- **进程内计数器**——恢复的会话从零开始。

## 测试

```bash
cd plugins/dsh-loop-budget && node --test
```

## License

MIT
