# MetaOntic Content · MetaOntic 自媒体助手

面向自媒体创作者的 AI 内容创作助手。0.1.0 仅验证 DSH 插件加载和详情页。选题、写作、优化和多平台改写均未实现。无需 API Key，不发起模型请求。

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

配置输出应含同名插件条目。启动后在简体中文 Web 界面的插件管理器打开对应组合包详情，检查以下文字。

- MetaOntic 自媒体助手
- 面向自媒体创作者的 AI 内容创作助手。
- 插件已成功加载。

配置条目仅证明补丁已合并。若 Web 启动失败，请检查 DSH 输出指向的诊断日志中的插件状态及端口监听错误。停止宿主后可在同一终端执行 `dsh plugin --profile web remove dsh-metaontic-content`，再执行 `unset DSH_HOME` 退出临时环境。

## 架构与目录

- src/index.ts 和 src/app/plugin.ts 提供 ESM 入口和 Cordis 生命周期管理。
- src/client.ts 由宿主模块加载器执行，使用宿主 React 渲染详情页。
- cordis.patch.yml 声明插件挂载项，locale/ 保存中英文元数据。
- dist/ 保存 tsc 生成的脚本，tests/ 保存自动化测试。
- 源码仓库的 docs/architecture.md 记录接入依据与扩展方式。
