# dsh-session-edit

在 DSH Desktop 中编辑较早发送的用户消息，并从编辑后的内容继续会话。后续对话会从当前有效上下文中移除，但已经发生的文件修改和其他外部操作不会回滚。

## 安装

要求 DSH Desktop `>=0.2.3-alpha.1`。插件用 WebServer 的 `auth: 'required'` 声明路由准入，并消费其传入的 Peer；DSH `0.2.2-rc.1` 到 `0.2.2-rc.5` 使用已被移除的 `connection.requestRejection`，请改用 [`legacy/0.2.2-rc`](https://github.com/guilianerde/dsh-plugins/tree/legacy/0.2.2-rc) 分支。

本包尚未发布到 npm，`dsh plugin add dsh-session-edit` 会因 registry 中不存在该包而失败。请从 GitHub 安装，或链接本地目录。

在 DSH Desktop 界面中安装（推荐）：打开「插件」页 →「添加插件」，填入

```text
github:guilianerde/dsh-plugins#main&path:/plugins/dsh-session-edit
```

命令行安装（macOS / Linux）：

```bash
dsh plugin --profile desktop add \
  'github:guilianerde/dsh-plugins#main&path:/plugins/dsh-session-edit'
```

Windows 上 `dsh` 是 `.cmd` 包装，`&` 会被 cmd.exe 截断，单引号无效，必须使用双引号：

```bat
dsh plugin --profile desktop add "github:guilianerde/dsh-plugins#main&path:/plugins/dsh-session-edit"
```

PowerShell 把双引号原样传给 cmd.exe：

```powershell
dsh plugin --profile desktop add '"github:guilianerde/dsh-plugins#main&path:/plugins/dsh-session-edit"'
```

本地开发可直接链接，无需网络：

```bash
dsh plugin --profile desktop add link:/path/to/dsh-plugins/plugins/dsh-session-edit
```

安装后重启 DSH Desktop。

## 使用

1. 将鼠标移到一条用户消息上。
2. 点击消息操作栏中的编辑按钮。
3. 修改内容并点击“发送”。
4. DSH 从这条编辑后的消息重新开始生成，后续历史不再进入当前上下文。

并不是每条用户消息都会出现编辑按钮。DSH 的 Chat 把消息分成 `user` 和 `steering` 两类：只有开启一个新 turn 的 `user` 消息承载消息来源装饰插槽，编辑按钮就挂在这个插槽上；`steering` 行的渲染器会把这个插槽整块关掉，所以插话消息上根本没有位置可以放按钮。

## 限制

- 只能编辑当前有效上下文中的纯文本用户消息。
- 只有开启一个新 turn 的用户消息显示编辑按钮。Agent 还在运行时你插话发送的消息属于 steering，不显示按钮，也无法编辑：DSH 不给 steering 行渲染该插槽，Host 端也会拒绝。判断依据很简单——上一轮回复已经结束、由这条消息开启新一轮的，可以编辑；在回复过程中催问或补充的，不能编辑。
- 带附件的消息、非用户消息，以及同一 turn 中包含多条用户消息的位置不能编辑。
- Agent 正在运行或队列尚未清空时不能提交编辑。
- 编辑不会撤销已经执行的文件修改、工具调用或其他外部操作。

## 开发与发布检查

```bash
npm test
npm pack --dry-run --json
```
