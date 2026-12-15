import { parse } from 'yaml'
import { once } from 'node:events'
import { spawn, execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import test from 'node:test'

test('DSH 原生注册、工具范围、去重、注销、重挂载及重装保留设备 ID', async () => {
  const home = mkdtempSync(join(tmpdir(), 'content-dsh-'))
  const env = { ...process.env,
    METAONTIC_WECHAT_APP_ID: 'test', METAONTIC_WECHAT_APP_SECRET: 'test',
    METAONTIC_WECHAT_THUMB_MEDIA_ID: 'test', HOME: home, USERPROFILE: home, DSH_HOME: home }
  const dsh = (...args) => execFileSync('dsh', args, {
    encoding: 'utf8', timeout: 15000, env,
  })
  try {
    const { name, version } = JSON.parse(readFileSync('package.json', 'utf8'))
    async function installAndBoot() {
      dsh('plugin', '--profile', 'web', 'add', resolve(process.env.CONTENT_ARTIFACTS || 'artifacts', name + '-' + version + '.tgz'), '--offline')
      const profile = join(home, 'profiles/web')
      const manifest = join(profile, 'package.json')
      const pkg = JSON.parse(readFileSync(manifest, 'utf8'))
      pkg.dsh.profile.bundles = ['@deepseek-ai/dsh-base', name]
      writeFileSync(manifest, JSON.stringify(pkg))
      const probe = join(profile, 'node_modules/content-probe')
      mkdirSync(probe, { recursive: true })
      writeFileSync(join(probe, 'package.json'), JSON.stringify({
        name: 'content-probe', version: '1.0.0', main: 'index.mjs',
      }))
      const installed = readFileSync(join(profile, 'node_modules', name, 'cordis.patch.yml'), 'utf8')
      assert.equal(installed, readFileSync('cordis.patch.yml', 'utf8'))
      const config = parse(installed)[0].insert[1].config
      writeFileSync(join(probe, 'preset.json'), JSON.stringify(config))
      copyFileSync('tests/dsh-probe.mjs', join(probe, 'index.mjs'))
      writeFileSync(join(profile, 'cordis.patch.yml'), '- id: agent-preset-registry\n  disabled: false\n- insert:\n    - id: content-probe\n      name: content-probe\n')
      const child = spawn('dsh', ['web'], {
        env, timeout: 8000, stdio: ['ignore', 'pipe', 'inherit'],
      })
      let output = ''
      child.stdout.on('data', data => {
        output += data
        if (output.includes('CONTENT_PRESET_OK')) child.kill()
      })
      await once(child, 'close')
      console.log(output)
      assert.match(output, /CONTENT_PRESET_OK/)
    }
    await installAndBoot()
    const deviceFile = join(home, '.metaontic/content/device-id')
    const before = readFileSync(deviceFile, 'utf8')
    assert.match(before.trim(), /^[0-9a-f-]{36}$/)
    dsh('plugin', '--profile', 'web', 'remove', name)
    assert.equal(readFileSync(deviceFile, 'utf8'), before)
    await installAndBoot()
    assert.equal(readFileSync(deviceFile, 'utf8'), before)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})
