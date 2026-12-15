---
name: metaontic-content-release
description: 在 dsh-metaontic-content 仓库准备发版、演练、发布或续发 npm 包，核验 DSH 原生 Agent 和线上安装包。适用于“发布一版”“继续发布”“检查是否发布成功”。不用于发布自媒体文章。
---

# MetaOntic Content 发版

在项目根目录操作。使用 Node 24、npm 和本机 dsh。先读 docs/versioning.md、package.json、.npmrc，检查 git status -sb 和 artifacts/。保留未提交的用户改动。不要把 Git 提交、推送、标签或 GitHub Release 附带在 npm 发版中，除非用户要求。

## 决定版本

- 准备、演练和核验不上传。演练默认不改版本。明确要求发版时，按用户指定的版本或已准备的候选版本执行。
- 对照 npm 官方源的 versions 与 dist-tags。查询失败时可继续本地检查，但不能推断版本可用。网络故障、登录失败或等待二次验证都不构成升版理由。
- 续发已有版本先核验原包。线上同版本同摘要则结束，摘要不同则停止并报告冲突。仅在用户要求发布新的改动且当前版本已使用时计算下一个版本。第三段、第二段均满 100 进位，使用项目命令，不用 npm version patch。

```sh
registry=https://registry.npmjs.org/
npm view dsh-metaontic-content versions dist-tags --json --registry="$registry"
next=$(npm run --silent version:next)
# 仅在确定需要升版后执行下一行
npm version "$next" --no-git-tag-version
```

## 本地验证

依赖缺失时执行 npm ci。以下命令逐步执行，失败先修复。npm test 自动重建。npm pack --dry-run 只预览。新包使用 npm pack 生成到 artifacts/。同名包已存在时先运行检查脚本，避免覆盖。若源文件已变，明确区分重做候选包和续发原包，保留原包及摘要。

```sh
npm run typecheck
npm test
npm pack --dry-run
# 仅在需要生成新包时执行 npm pack
check=skills/metaontic-content-release/scripts/check.mjs
node --experimental-strip-types "$check"
node --test tests/dsh.test-integration.mjs
```

直接运行集成测试可复用同一份 tgz。npm run test:dsh 会重新打包。检查预设注册、作用域工具数为零、卸载及重新挂载。无 DSH 时如实标注未验证。不要调用付费模型。脚本比较当前构建、锁文件、导出资源和 tarball，输出 SHA-512。续发时若工作区已漂移，用原版本对应的构建核验，勿直接重打。

## 发布与核验

仅在当前任务明确授权 npm 发布后上传。使用 npm-publish 技能处理登录及二次验证（如可用）。保持等待授权的 CLI 会话，不记录令牌、验证码或授权链接。以下命令使用已核验的精确文件。

```sh
registry=https://registry.npmjs.org/
file="artifacts/dsh-metaontic-content-$(node -p "require('./package.json').version").tgz"
npm whoami --registry="$registry"
npm publish "./$file" --access public --tag latest --registry="$registry"
node --experimental-strip-types skills/metaontic-content-release/scripts/check.mjs --online
```

发布前再次确认版本未被占用，避免将 latest 指向比当前线上更旧的版本。登录失败先恢复认证。若返回 202、超时或版本冲突，先查询线上状态，不盲目重发。短暂延迟可间隔 10 秒复查两次，仍不确定则报告待核验。遇到 DNS 限制，给出带实际版本和 artifacts/ 路径的终端命令。不要要求重复授权来解决 DNS 故障。

报告版本、包路径、测试结果、官方源版本和摘要是否一致、latest 指向以及未完成项。用户要求镜像核验时另查 registry.npmmirror.com，单独报告同步情况。
