import { once } from 'node:events'
import { spawn, execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import test from 'node:test'

test('DSH 原生注册、工具范围、去重、注销及重挂载', async () => {
  const home = mkdtempSync(join(tmpdir(), 'content-dsh-'))
  const dsh = (...args) => execFileSync('dsh', args, {
    encoding: 'utf8', timeout: 15000, env: { ...process.env, DSH_HOME: home },
  })
  try {
    const { name, version } = JSON.parse(readFileSync('package.json', 'utf8'))
    dsh('plugin', '--profile', 'web', 'add', resolve('artifacts', name + '-' + version + '.tgz'), '--offline')
    const profile = join(home, 'profiles/web')
    const manifest = join(profile, 'package.json')
    const pkg = JSON.parse(readFileSync(manifest, 'utf8'))
    pkg.dsh.profile.bundles = ['@deepseek-ai/dsh-base', name]
    writeFileSync(manifest, JSON.stringify(pkg))
    const probe = join(profile, 'node_modules/content-probe')
    mkdirSync(probe)
    writeFileSync(join(probe, 'package.json'), JSON.stringify({
      name: 'content-probe', version: '1.0.0', main: 'index.mjs',
    }))
    copyFileSync('tests/dsh-probe.mjs', join(probe, 'index.mjs'))
    writeFileSync(join(profile, 'cordis.patch.yml'), '- id: agent-preset-registry\n  disabled: false\n- insert:\n    - id: content-probe\n      name: content-probe\n')
    const child = spawn('dsh', ['web'], {
      env: { ...process.env, DSH_HOME: home }, timeout: 8000, stdio: ['ignore', 'pipe', 'inherit'],
    })
    let output = ''
    child.stdout.on('data', data => {
      output += data
      if (output.includes('CONTENT_PRESET_OK')) child.kill()
    })
    await once(child, 'close')
    console.log(output)
    assert.match(output, /CONTENT_PRESET_OK/)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})
