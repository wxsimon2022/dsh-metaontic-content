# 架构与宿主边界

## 加载路径

DSH profile 按 package.json 的 dsh.bundle.patch 合并 cordis.patch.yml。补丁通过包名定位根导出 dist/index.js。src/index.ts 只转出 app/plugin 的 name 和 apply。当前配置为空，没有需要保存的选项。

宿主调用 apply(ctx) 后，ctx.effect 的同步回调记录加载日志并返回清理函数。WeakSet 以上下文区分实例，释放时删除标记。初始化异常附带包名和原始 cause。插件没有常驻任务、网络请求或全局监听器。

Web 客户端独立加载 ./client。tsc 使用 legacy 模块检测，保留没有 import/export 的普通客户端脚本。window.__ModuleLoader__.load 注册工厂，工厂从宿主取得 React 并声明 slots 依赖。ctx.slots.inject 等待插件管理器提供 plugins.bundle.config，ctx.slots.register 以包名为键挂载页面。ctx.effect 托管注入返回的清理函数。页面提示表示客户端挂载成功，未跨进程查询后端。元数据支持 zh 和 en，验证页固定简体中文。

## 依据与发布边界

- 本地 metaontic-video 4.6.70 的 package.json、cordis.patch.yml、src/client.ts、src/platform/settings/client.ts 提供组合包、客户端工厂和槽位示例。
- 本地 dsh-metaontic-image 依赖中的 @deepseek-ai/cordis 4.1.0 的 src/fiber.ts、src/logger.ts 定义副作用与日志。@deepseek-ai/dsh-client-ui-plugin-manager 0.2.2-rc.5 的 README.zh.md 说明详情页键。项目只声明使用到的结构类型，不打包宿主库。
- npm 包通过 files 限制脚本和静态资源，通过 exports 暴露入口、客户端、语言文件和包描述。发布前检查版本、依赖、打包清单和目标宿主。未核实插件市场审核流程。

## 后续扩展

有实际业务时由 app 装配 businesses 模块。宿主配置可参考视频插件的 Config 导出和补丁 config。需要预设时参考该项目 src/agents/presets/image-creator.ts，通过子路径导出 @deepseek-ai/dsh-agent-preset，并在补丁中声明预设及其配置。当前不注册 Agent。出现复用需求后再提取 platform 适配和 ui 组件，业务模块无需直接依赖浏览器加载器。
