# MetaOntic Content 版本规范

初始版本为 **v0.1.0**。发布说明和 Git 标签采用 vX.Y.Z，npm 的 package.json 与 package-lock.json 使用 X.Y.Z。

每次正式发布将第三段加 1。第三段达到 100 时归零，第二段加 1。第二段达到 100 时也归零，第一段加 1。后两段取值均为 0 至 99，不补前导零。第一段不按 100 进位。

| 当前版本 | 下一版本 |
| --- | --- |
| v0.1.0 | v0.1.1 |
| v0.1.98 | v0.1.99 |
| v0.1.99 | v0.2.0 |
| v0.99.99 | v1.0.0 |
| v1.0.0 | v1.0.1 |

打包产物统一存放在 `artifacts/`，发布时使用该目录下对应版本的 .tgz 文件。

## 发布前操作

运行 `npm run version:next` 只预览下一版本。确定要升级时，在项目根目录执行以下命令，同步更新清单和锁文件，不自动提交、创建标签或发布。

```sh
next=$(npm run --silent version:next) && npm version "$next" --no-git-tag-version
npm run typecheck && npm test && npm pack --dry-run
```

请使用计算出的完整版本号。npm 内置的 patch 自增不会自动执行本项目的满 100 进位规则。
