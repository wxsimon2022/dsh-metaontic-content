# MetaOntic Content

[简体中文](README.md) · [Usage examples](plugin-detail.en.md) · [Changelog](CHANGELOG.md)

MetaOntic Content adds **Content Creator** to DeepSeek Harness. Use a native DSH conversation to explore topics, compare headlines, plan an article or revise a draft. The assistant defaults to Simplified Chinese.

## Build and try locally

Use Node.js 24, npm and the DSH CLI. The host integration was tested with DSH 0.3.0-rc.2. Run the following from the repository root in a fresh shell.

```sh
npm ci
npm run typecheck
npm test
npm pack
export DSH_HOME="$(mktemp -d)"
version=$(node -p "require('./package.json').version")
dsh plugin --profile web add "$PWD/artifacts/dsh-metaontic-content-$version.tgz" --offline
dsh web
```

Choose **Content Creator** in a new conversation. Model use follows your DSH provider and billing settings. The default preset restricts inherited tools. Paste text directly into chat.

## Development

Run `npm run build` to compile TypeScript. The root `cordis.patch.yml` is maintained in source control and packaged unchanged. Run `npm run test:dsh` for an isolated host registration test without a model request. It repacks the current version in `artifacts/`. To test an existing archive without replacing it, run `node --test tests/dsh.test-integration.mjs`.

## Local device ID

On first load, the plugin creates a random UUID in `~/.metaontic/content/device-id` on the DSH host. Profiles using the same home directory share it. Updates and uninstallation leave it in place. The plugin does not collect hardware identifiers or send the ID to a server or model. Deleting the file causes a new ID to be created on the next load.

## License

See the [MetaOntic Content Source-Available License 1.0](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md). The Chinese license terms govern.
