# dsh-permanent-session-delete

在 DSH Desktop 的会话菜单中永久删除本地会话及其消息记录。该操作不可撤销。

## 安装

要求 DSH Desktop `>=0.2.3-alpha.1`。插件用 WebServer 的 `auth: 'required'` 声明路由准入，并消费其传入的 Peer；DSH `0.2.2-rc.1` 到 `0.2.2-rc.5` 使用已被移除的 `connection.requestRejection`，请改用 [`legacy/0.2.2-rc`](https://github.com/guilianerde/dsh-plugins/tree/legacy/0.2.2-rc) 分支。

本包尚未发布到 npm，`dsh plugin add dsh-permanent-session-delete` 会因 registry 中不存在该包而失败。请注意 npm 上另有同名的 `dsh-session-delete@0.1.0`，它与本插件不是同一个包。请从 GitHub 安装，或链接本地目录。

在 DSH Desktop 界面中安装（推荐）：打开「插件」页 →「添加插件」，填入

```text
github:guilianerde/dsh-plugins#main&path:/plugins/dsh-session-delete
```

命令行安装（macOS / Linux）：

```bash
dsh plugin --profile desktop add \
  'github:guilianerde/dsh-plugins#main&path:/plugins/dsh-session-delete'
```

Windows 上 `dsh` 是 `.cmd` 包装，`&` 会被 cmd.exe 截断，单引号无效，必须使用双引号：

```bat
dsh plugin --profile desktop add "github:guilianerde/dsh-plugins#main&path:/plugins/dsh-session-delete"
```

PowerShell 把双引号原样传给 cmd.exe：

```powershell
dsh plugin --profile desktop add '"github:guilianerde/dsh-plugins#main&path:/plugins/dsh-session-delete"'
```

本地开发可直接链接，无需网络：

```bash
dsh plugin --profile desktop add link:/path/to/dsh-plugins/plugins/dsh-session-delete
```

安装后重启 DSH Desktop。

## 使用

1. 在左侧会话列表中找到目标会话。
2. 打开该会话的行菜单。
3. 选择“永久删除会话”。
4. 阅读确认对话框并确认删除。

删除当前打开的会话后，插件会尝试切换到新会话。

## 安全行为

- 先取消运行中的 Agent，等待其停止，再刷新会话持久化状态。
- 仅删除已核对会话 ID、JSONL 文件名和规范化目录结构的本地会话目录。
- 如果路径、符号链接或会话身份无法验证，则拒绝删除。
- 删除成功后才通知 DSH 更新会话列表。

## 限制

- 仅支持本地 JSONL 会话存储；不符合预期路径结构的会话会拒绝删除。
- 不删除项目文件、工作区或其他会话。
- 删除后无法从插件界面恢复。

## 开发与发布检查

```bash
npm test
npm pack --dry-run --json
```
