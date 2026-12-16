# 架构与宿主边界

## 加载路径

src/app/device-id.ts 在主入口首次激活时读取系统用户主目录下的 `.metaontic/content/device-id`。仅当文件不存在时创建 UUID v4，通过同目录硬链接发布完整文件，并发写入者复用已创建的 ID。文件系统必须支持硬链接。格式错误或访问失败会阻止主入口初始化，保留原文件及错误原因。该 ID 用于标识宿主用户环境，不能作为认证凭据。测试使用临时主目录。

DSH profile 按 package.json 的 dsh.bundle.patch 合并根目录 cordis.patch.yml。补丁通过包名定位根导出 dist/index.js。src/index.ts 只转出 app/plugin 的 name 和 apply。主入口的配置为空，没有需要保存的选项。

宿主调用 apply(ctx) 后，ctx.effect 的同步回调记录加载日志并返回清理函数。WeakSet 以上下文区分实例，释放时删除标记。初始化异常附带包名和原始 cause。插件没有常驻任务、网络请求或全局监听器。

Web 客户端独立加载 ./client。tsc 使用 legacy 模块检测，保留没有 import/export 的普通客户端脚本。window.__ModuleLoader__.load 注册工厂，工厂从宿主取得 React 并声明 slots 依赖。ctx.slots.inject 等待 settings.section，使用独立 ID dsh-metaontic-content-wechat 注册「微信公众号」页面。插件管理器可按注册模块关联同一页面。ctx.effect 托管清理函数。页面通过本机认证接口管理公众号，密钥不回显。元数据支持 zh 和 en，验证页固定简体中文。

## 依据与发布边界

- 本地 metaontic-video 4.6.70 的 package.json、cordis.patch.yml、src/client.ts、src/platform/settings/client.ts 提供组合包、客户端工厂和槽位示例。
- 本地 dsh-metaontic-image 依赖中的 @deepseek-ai/cordis 4.1.0 的 src/fiber.ts、src/logger.ts 定义副作用与日志。@deepseek-ai/dsh-client-ui-settings 0.3.0-rc.2 的 src/client/contract/slots.ts 定义设置页注册接口。项目只声明使用到的结构类型，不打包宿主库。
- npm 包通过 files 限制脚本和静态资源，通过 exports 暴露入口、客户端、语言文件和包描述。发布前检查版本、依赖、打包清单和目标宿主。未核实插件市场审核流程。

## 单 Agent 注册与作用域

本机 DSH 0.3.0-rc.2 的 app.asar 内含下列 @deepseek-ai 包。依据各包的 lib/index.js 和 README.zh.md，采用与 metaontic-video 预设相同的子路径导出方式。

1. 根目录 cordis.patch.yml 是唯一的注册配置源，使用带中文注释的缩进式 YAML，顶层保留 DSH 要求的补丁数组。直接编辑并随源码提交，构建和清理均不改写。presets/content-creator/locale/ 提供静态预设语言资源。src/agents/persona.ts 将 prompts/content-creator.ts 组合的完整提示词传给宿主 dsh-persona.apply，补丁只引用人设模块。
2. src/agents/preset.ts 转出宿主的 dsh-agent-preset 默认插件。该插件的 Service.init 调用 agentPresets.register，并将注销函数交给 Cordis。宿主拒绝重复 ID。应用层不再手动注册第二次。宿主提供的运行时模块只做不透明类型声明。
3. dsh-agent-preset-registry 为预设创建独立作用域。新会话选择 content-creator 后沿用宿主模型、会话和上下文，dsh-persona 的 prefix 注入提示词，独立的 compaction 组提供原生压缩。卸载时注册表移除条目，已持有旧版本的会话释放最后一个引用后，宿主才销毁旧子树。
4. src/agents/text-only.ts 仅在预设子树注入 tools。dsh-tools 的 restrict 将显式 allow 转成 Set，admits 对集合外的继承工具返回 false。空集合屏蔽所有继承工具。该限制由宿主 effect 管理，不给其他预设安装全局拦截器。当前子树不注册业务工具。

限制只针对继承的工具。宿主作用域自行注册的工具可能豁免，用户另行修改预设或安装向会话直接注入工具的扩展后应重新核验。提示词不能替代权限控制。插件未授予 Shell、文件编辑、浏览器、检索、自动发布或付费外部服务工具，宿主原生模型请求仍按用户配置运行。

## 验证及扩展

npm test 检查静态补丁、全文摘要、资源导出和原有生命周期。npm run test:dsh 将安装包放入临时 profile，仅启用基础组合包、本插件及测试探针，启用原生预设注册表，无需监听端口。探针检查注册表、作用域挂载、工具可见性及重复 ID 拒绝，并使用独立测试 ID 验证相同定义的注销和重挂载。测试结束删除临时 profile。探针不随 npm 包发布。

后续文字行为优先调整提示词并复核摘要和人工用例。新增工具前先明确授权范围，并重新验证预设与会话作用域。

## 微信公众号写作规则

通用人设、意图、交流与上下文之后，wechat/index.ts 按选题、标题、结构、正文、风格、改稿、审校顺序拼接专项规则，最后追加全局真实性和工具边界。适用范围由文本说明，宿主不按关键词切换模块。审校在同次生成内完成。

按 Unicode 码点计数，含换行，第二阶段 2718 字符，第三阶段 2920 字符。合并通用规则后新增的篇幅主要用于八种文体、自然表达、成稿格式与审校。字符数不等同于模型 token 数。参见[公众号写作人工验收](wechat-writing-acceptance.md)。
