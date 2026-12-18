# MetaOntic Content · MetaOntic 自媒体助手

[English](README.en.md) · [使用示例](plugin-detail.md) · [更新日志](CHANGELOG.md)

面向自媒体创作者的 AI 内容创作助手。0.1.1 提供 DSH 原生单 Agent「自媒体创作助手」（Content Creator）。可通过对话讨论选题、生成标题和大纲、直接写作或改稿。加载插件不会调用模型。对话沿用 DSH 的模型和计费配置。

## 本地设备 ID

安装后首次由 DSH 加载插件时，会在运行宿主的系统用户主目录生成 `~/.metaontic/content/device-id`。这是随机 UUID，同一主目录下的不同 DSH 配置共用它。插件更新和卸载不会删除它。插件不采集硬件信息，不上传 ID，也不把它加入对话。

如需保留原 ID，请保留此文件。删除后下次加载会生成新 ID。文件损坏时请从备份恢复。请勿将它复制到其他设备。

## 授权说明

适用 [MetaOntic Content 源码可见许可协议 1.0](LICENSE)。可查看、学习源码，运行未经修改的软件，免费分享保留全部声明的完整原版。修改或销售所覆盖的源码须事先获得相应权利人书面授权。详见协议全文和[第三方组件说明](THIRD_PARTY_NOTICES.md)。

## 版本规范

从 v0.1.0 起每次发布第三段加 1，第三段和第二段均满 100 进 1。运行 `npm run version:next` 预览下一版本，详见[版本规范](docs/versioning.md)。

## 环境与开发

使用 Node.js 22.19 以上和 npm，建议 Node.js 24。本机验证使用 Node.js 24.16.0 和 DSH 0.3.0-rc.2。请在项目根目录运行以下命令。

```sh
npm ci
npm run typecheck
npm run build
npm test
npm pack --dry-run
# 装有 DSH 时可运行隔离宿主测试，无需发送对话
npm run test:dsh
```

修改 TypeScript 后重新构建。测试会先重新构建，再通过 Node 内置测试运行器检查入口和生命周期。npm run clean 只删除 dist。npm pack 会自动重建，安装包统一输出至 artifacts/。同版本重新打包会覆盖该目录中的同名文件。

## 本地安装和验证

以下示例在同一终端使用临时 DSH_HOME，避免改变现有 Web 配置。需要已安装 dsh 命令。

```sh
npm pack
export DSH_HOME="$(mktemp -d)"
dsh plugin --profile web add "$PWD/artifacts/dsh-metaontic-content-$(node -p "require('./package.json').version").tgz" --offline
dsh web --dump-config | grep dsh-metaontic-content
dsh web
```

配置输出应含插件和预设条目。新建会话，在 Agent 选择器中选择「自媒体创作助手」，确认简介和图标。使用已授权的模型发送“给我 5 个关于故乡的标题”，检查是否只返回标题。更多场景见 [人工验收](docs/agent-acceptance.md)。默认预设不提供检索、文件操作或发图工具。

启动后在简体中文 Web 界面的插件管理器打开对应组合包详情，检查以下文字。

- MetaOntic 自媒体助手
- 面向自媒体创作者的 AI 内容创作助手。
- 插件已成功加载。

配置条目仅证明补丁已合并。若 Web 启动失败，请检查 DSH 输出指向的诊断日志中的插件状态及端口监听错误。停止宿主后可在同一终端执行 `dsh plugin --profile web remove dsh-metaontic-content`，再执行 `unset DSH_HOME` 退出临时环境。

## 架构与目录

- src/index.ts 和 src/app/plugin.ts 提供 ESM 入口和 Cordis 生命周期管理。
- src/client.ts 由宿主模块加载器执行，使用宿主 React 渲染详情页。
- src/agents/ 保存预设定义、人设和权限限制，presets/icons/ 保存图标。
- 根目录 cordis.patch.yml 持久化维护插件与预设注册项，构建时原样打包。presets/content-creator/locale/ 和 locale/ 分别保存预设和插件元数据。
- dist/ 保存 tsc 生成的脚本，tests/ 保存自动化测试。
- 源码仓库的 docs/architecture.md 记录接入依据与扩展方式。

## 同步到微信公众号草稿箱

在本机 DSH 打开「设置 → 微信公众号」即可独立管理账号。也可以从插件管理中的「MetaOntic 自媒体助手」进入同一页面。

1. 点击「添加公众号」，填写公众号名称（必填，不可重复）、AppID 和 AppSecret。点击「测试连接」可验证微信鉴权。
2. 点击「保存账号」。可继续添加其他公众号，或选中已有账号测试、改名、更新密钥和移除。密钥留空表示保留原值。账号以明文保存在本机用户目录 `~/.metaontic/content/wechat.json`，文件权限为 0600，请勿分享。
3. 在「自媒体创作助手」对话中附上本篇封面（单张 PNG 或 JPEG，最多 2 MB），同时说“用这张图作封面，把定稿同步到「品牌周刊」的草稿箱”。也可直接提供目标账号已有的永久图片素材 ID。多个账号需指定名称。
4. 核对审批中的账号、标题和正文，选择仅允许一次。附件会上传至目标公众号永久素材库，草稿失败时素材也可能保留。每次成功新增一篇草稿，返回 media_id。结果未知时先到后台检查，避免重复。正文按纯文本分段，不上传文内图片，不覆盖旧稿或群发。

打开设置页时，DSH 会通过 api.ipify.org 查询公网出口 IPv4，查询不携带公众号凭据。复制该 IP 并添加到微信公众平台的 IP 白名单。使用分流代理时，以测试连接时微信返回的 IP 为准。

账号须具备相应接口权限，并按微信后台要求配置出口 IP 白名单。原有环境变量 `METAONTIC_WECHAT_APP_ID` 和 `METAONTIC_WECHAT_APP_SECRET` 仍可提供一个只读账号。封面按篇指定，不再读取固定封面变量。
