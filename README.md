# dsh-plugins

DeepSeek Harness (DSH) 插件合集。仓库根目录下每个 `plugins/<名字>/` 子目录是一个独立插件，可单独安装、单独开发。

## 插件列表

| 插件 | 说明 |
|---|---|
| [sidebar-browser-control](plugins/sidebar-browser-control/) | 让 Agent 操作 DSH 桌面端内置的侧边栏浏览器；工具严格作用于发起调用的会话，web 模式明确不可用 |
| [dsh-session-edit](plugins/dsh-session-edit/) | 编辑历史用户消息，并从编辑后的内容继续会话 |
| [dsh-permanent-session-delete](plugins/dsh-session-delete/) | 从会话菜单中永久删除本地会话及消息记录 |

## 安装

本仓库的插件**尚未发布到 npm**，`dsh-session-edit`、`dsh-permanent-session-delete`、`dsh-sidebar-browser-control` 在 registry 上都不存在。请从 GitHub 安装，或链接本地目录。

### 在 DSH Desktop 界面中安装（推荐）

打开「插件」页 →「添加插件」，在“包名或地址”中填入下面之一：

```text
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

### 版本要求

三个插件都调用 `ctx.connection.requestRejection`。该 API 在 DSH `0.2.2-rc.1` 到 `0.2.2-rc.5` 中存在，从 `0.2.3-alpha.1` 起已被移除。支持的 Desktop 版本为 `>=0.2.2-rc.1 <0.2.3-alpha.1`；装到 0.2.3 及以上会在插件加载时报 `ctx.connection.requestRejection is not a function`，必须先迁移插件改用 `admit` 与 `webServer.register({ auth })`。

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
cd plugins/dsh-session-edit
npm install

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
