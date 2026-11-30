# dsh-plugins

DeepSeek Harness (DSH) 插件合集。仓库根目录下每个 `plugins/<名字>/` 子目录是一个独立插件，可单独安装、单独开发。

## 插件列表

| 插件 | 说明 |
|---|---|
| [dsh-loop-budget](plugins/dsh-loop-budget/) | 长任务收敛提醒：一轮的步数、工具调用或同一工具的连续失败越过阈值时注入一条模型可见提醒；从不拒绝调用或结束一轮 |
| [sidebar-browser-control](plugins/sidebar-browser-control/) | 让 Agent 操作 DSH 桌面端内置的侧边栏浏览器；工具严格作用于发起调用的会话，web 模式明确不可用 |
| [dsh-session-edit](plugins/dsh-session-edit/) | 编辑历史用户消息，并从编辑后的内容继续会话 |
| [dsh-permanent-session-delete](plugins/dsh-session-delete/) | 从会话菜单中永久删除本地会话及消息记录 |

## 安装

本仓库的 `main` 分支面向 **DSH `>=0.2.3-alpha.1`**，使用 WebServer 的 `auth` 路由准入。三个插件都**未发布到 npm**，请从 GitHub 安装，或链接本地目录。

需要 `0.2.2-rc.1` 到 `0.2.2-rc.5` 的旧版 DSH，请改用 [`legacy/0.2.2-rc`](https://github.com/guilianerde/dsh-plugins/tree/legacy/0.2.2-rc) 分支；那一段运行时使用已被移除的 `connection.requestRejection`，与 main 的实现不通用。

### 在 DSH Desktop 界面中安装（推荐）

打开「插件」页 →「添加插件」，在“包名或地址”中填入下面之一：

```text
github:guilianerde/dsh-plugins#main&path:/plugins/dsh-loop-budget
github:guilianerde/dsh-plugins#main&path:/plugins/dsh-session-edit
github:guilianerde/dsh-plugins#main&path:/plugins/dsh-session-delete
```

客户端直接调用内置 pnpm，不经过 cmd.exe，因此地址中的 `&` 会被完整保留。

### 命令行安装

macOS / Linux：

```bash
dsh plugin --profile desktop add \
  'github:guilianerde/dsh-plugins#main&path:/plugins/dsh-session-edit'
```

Windows 上 `dsh` 是 `.cmd` 包装，`&` 会被 cmd.exe 当成命令分隔符。用单引号包住地址**不能**避免截断，必须让整段地址落在**双引号**内：

```bat
dsh plugin --profile desktop add "github:guilianerde/dsh-plugins#main&path:/plugins/dsh-session-edit"
```

PowerShell 里再加一层单引号，把双引号原样传下去：

```powershell
dsh plugin --profile desktop add '"github:guilianerde/dsh-plugins#main&path:/plugins/dsh-session-edit"'
```

安装后重启 DSH Desktop。固定版本时，将 `main` 替换为 tag 或 commit。

## 源码与本地开发

`sidebar-browser-control` 当前仍按源码构建后链接：

```bash
cd plugins/sidebar-browser-control
npm install
npm run build:client

dsh plugin --profile desktop add link:<本仓库>/plugins/sidebar-browser-control
```

其他本地开发插件也可以直接链接。`link:` 地址不含 `&`，Windows 同样可用：

```bash
dsh plugin --profile desktop add link:/path/to/dsh-plugins/plugins/dsh-session-edit
dsh plugin --profile desktop add link:/path/to/dsh-plugins/plugins/dsh-session-delete
```

Windows 使用盘符路径：

```bat
dsh plugin --profile desktop add link:D:/path/to/dsh-plugins/plugins/dsh-session-edit
```

每个插件自己的 README 包含使用限制、安装命令和验证步骤。

## 新增插件

在 `plugins/` 下新建目录，按现有插件的 `package.json`（`dsh.client`、`dsh.bundle.patch`）与 `cordis.patch.yml` 结构编写即可。每个子目录独立发布，不需要改动仓库根目录的包配置。

## License

MIT
