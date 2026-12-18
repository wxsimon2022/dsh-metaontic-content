// DSH 将客户端作为普通脚本执行，依赖由宿主的模块加载器提供。
;(() => {
  const id = 'dsh-metaontic-content'
  const slot = 'settings.section'
  type Dispose = () => void
  interface ClientContext {
    effect(start: () => Dispose, label: string): unknown
    slots: {
      inject(key: string, mount: () => Dispose): Dispose
      register(options: { name: string, id: string, order: number, label: () => string }, page: () => unknown): Dispose
    }
  }
  type React = { createElement(tag: string, props: Record<string, unknown> | null, ...children: unknown[]): unknown
    useState<T>(initial: T): [T, (value: T) => void]
    useEffect(effect: () => Dispose, deps: unknown[]): void
  }
  interface Loader {
    load(entry: {
      id: string
      factory(require: (key: 'react') => React): {
        inject: string[]
        apply(ctx: ClientContext): void
      }
    }): void
  }

  const active = new WeakSet<ClientContext>()
  const loader = (window as Window & { __ModuleLoader__?: Loader }).__ModuleLoader__
  if (!loader) throw new Error(id + ' 缺少 DSH 客户端模块加载器')
  loader.load({
    id,
    factory(require) {
      const { createElement: h, useState, useEffect } = require('react')
      type Account = { name: string; appid: string; source?: 'env' }
      const empty = { name: '', appid: '', secret: '' }
      const Page = () => {
        const [accounts, setAccounts] = useState<Account[]>([])
        const [edit, setEdit] = useState('')
        const [form, setForm] = useState(empty)
        const [busy, setBusy] = useState('status')
        const [message, setMessage] = useState('')
        const [failed, setFailed] = useState(false)
        const [loaded, setLoaded] = useState(false)
        const [connected, setConnected] = useState(false)
        const [ip, setIp] = useState<string | null>(null)
        const [copyHint, setCopyHint] = useState('')
        async function lookupIp(signal?: AbortSignal) {
          setIp(null)
          setCopyHint('')
          try {
            const response = await postSettings({ action: 'publicIp' }, signal)
            const data = response.ok && await response.json()
            if (!signal?.aborted) setIp(data?.ip || '')
          } catch {
            if (!signal?.aborted) setIp('')
          }
        }
        async function postSettings(body: unknown, signal?: AbortSignal) {
          return fetch(new URL('plugins/' + id + '/wechat', document.baseURI), {
            method: 'POST', mode: 'same-origin', redirect: 'error', signal,
            headers: { 'Content-Type': 'application/json', 'X-MetaOntic-Settings': '1' },
            body: JSON.stringify(body),
          })
        }
        const credentials = form.appid.trim() && (edit || form.secret.trim())
        function select(account?: Account) {
          setEdit(account?.appid ?? '')
          setForm(account ? { appid: account.appid, name: account.name, secret: '' } : empty)
          setMessage('')
          setConnected(false)
        }
        async function request(action: string, signal?: AbortSignal) {
          setBusy(action)
          setFailed(false)
          setMessage('')
          try {
            const response = await postSettings(action === 'status' || action === 'remove'
              ? { action, appid: edit } : { action, edit, ...form }, signal)
            const data = await response.json().catch(() => null) as { accounts: Account[]; error?: string } | null
            if (signal?.aborted) return
            if (!response.ok || !data) throw Error(data?.error || '无法访问设置，请在本机登录 DSH 后重试')
            if (action === 'test') {
              setConnected(true)
              setMessage('微信鉴权成功。草稿和素材权限将在同步时验证。')
            } else {
              setLoaded(true)
              setAccounts(data.accounts)
              const next = data.accounts.find(item => item.appid === form.appid)
              select(next ?? data.accounts[0])
              if (action === 'save') setMessage('已保存「' + form.name.trim() + '」，下次同步即可使用。')
              if (action === 'remove') setMessage('已移除本机账号设置，微信素材和草稿已保留。')
            }
          } catch (error) {
            if (signal?.aborted) return
            setFailed(true)
            setConnected(false)
            setMessage(error instanceof Error ? error.message : '操作失败，请重试')
          } finally {
            if (!signal?.aborted) setBusy('')
          }
        }
        useEffect(() => {
          const controller = new AbortController()
          void lookupIp(controller.signal)
          void request('status', controller.signal)
          return () => controller.abort()
        }, [])
        const line = '1px solid color-mix(in srgb,currentColor 16%,transparent)'
        const row = { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10 }
        const hint = { fontSize: 13, opacity: .72, lineHeight: 1.6, margin: 0 }
        const field = (key: keyof typeof form, label: string, placeholder: string) =>
          h('label', { style: { display: 'grid', gap: 6, fontSize: 14 } }, label,
            h('input', {
              type: key === 'secret' ? 'password' : 'text', placeholder,
              value: form[key], disabled: !!busy || !!selected?.source || (key === 'appid' && !!edit), autoComplete: 'off', spellCheck: false, required: key === 'name', maxLength: key === 'name' ? 32 : 256,
              style: { width: '100%', boxSizing: 'border-box', font: 'inherit', color: 'inherit', background: 'transparent', border: line, borderRadius: 8, padding: '10px 12px' },
              onChange: (event: Event) => {
                const value = (event.target as HTMLInputElement).value
                if (key !== 'name') setConnected(false)
                setMessage('')
                setForm({ ...form, [key]: value })
              },
            }))
        const button = (action: string, label: string, disabled = false) => {
          const primary = action === 'save'
          return h('button', {
            type: 'button', disabled: disabled || !!busy,
            style: { fontSize: 14, padding: '9px 15px', borderRadius: 8, border: line, background: primary ? '#087653' : 'transparent',
              color: primary ? '#fff' : 'inherit', opacity: disabled || busy ? .55 : 1, cursor: 'pointer' },
            onClick: () => {
              if (action !== 'remove' || window.confirm('移除「' + selected?.name + '」的本机设置？微信素材和草稿会保留。')) void request(action)
            },
          }, busy === action ? '处理中…' : label)
        }
        const duplicate = accounts.some(item => item.appid !== edit && item.name === form.name.trim())
        const selected = accounts.find(item => item.appid === edit)
        return h('section', { style: { display: 'grid', gap: 16, maxWidth: 600, margin: '0 auto', padding: '16px 4px' } },
          h('div', { style: { ...row, justifyContent: 'space-between' } },
            h('h3', { style: { fontSize: 19, margin: 0 } }, '微信公众号设置'),
            loaded && h('button', { type: 'button', disabled: !!busy, onClick: () => select(),
              style: { border: line, background: 'transparent', color: 'inherit', padding: '7px 12px', borderRadius: 8, cursor: 'pointer' } }, '＋ 添加公众号')),
          h('p', { style: { margin: 0, lineHeight: 1.6 } },
            h('strong', null, '测试连接前，'),
            '请在微信公众平台将运行 DSH 的本机公网出口 IP 加入该公众号的 IP 白名单。请勿填写局域网 IP。'),
          h('div', { style: row },
            ip ? h('code', { style: { fontSize: 16, userSelect: 'all' } }, ip)
              : h('span', { style: hint }, ip === null ? '正在查询出口 IP…' : '未能获取出口 IP，请重试或手动确认。'),
            ip && h('button', { type: 'button', onClick: async () => {
              try { await navigator.clipboard.writeText(ip); setCopyHint('已复制') }
              catch { setCopyHint('请手动复制上方 IP') }
            } }, '复制 IP'),
            ip !== null && h('button', { type: 'button', onClick: () => void lookupIp() }, '重新查询'),
            h('span', { role: 'status', style: hint }, copyHint)),
          h('p', { style: hint }, '由 ipify 查询。使用代理或多条网络线路时，请以微信检测到的 IP 为准。'),
          h('p', { style: hint }, '同步时说“把这篇文章同步到「公众号名称」的草稿箱”，并附上本篇封面。每次需确认，不会自动发布。'),
          !loaded ? (busy ? '正在加载设置…' : button('status', '重新加载')) :
            h('div', { style: { display: 'grid', gap: 15, minWidth: 0 } },
              accounts.length > 0 && h('div', { style: { display: 'grid', gap: 6, maxHeight: 195, overflowY: 'auto' } },
                ...accounts.map(account => h('button', {
                  key: account.appid, type: 'button', disabled: !!busy, 'aria-pressed': edit === account.appid,
                  onClick: () => select(account),
                  style: { ...row, justifyContent: 'space-between', textAlign: 'left', padding: '11px 13px',
                    border: edit === account.appid ? '1px solid #15996b' : line, borderRadius: 9, color: 'inherit',
                    background: edit === account.appid ? 'rgba(23,167,107,.09)' : 'transparent', cursor: 'pointer' },
                }, h('strong', { style: { overflowWrap: 'anywhere' } }, account.name),
                h('span', { style: hint }, 'AppID ···' + account.appid.slice(-6))))),
              h('div', { style: { ...row, justifyContent: 'space-between', paddingTop: 6 } },
                h('strong', null, edit ? '账号详情' : '添加公众号'),
                h('span', { style: hint }, connected ? '已通过鉴权' : edit ? '已配置' : '待填写')),
              selected?.source && h('p', { style: hint }, '此账号来自环境变量。请在启动 DSH 的环境中修改。'),
              field('name', '公众号名称（必填）', '请输入公众号名称，例如品牌周刊'),
              duplicate && h('span', { role: 'alert', style: hint }, '公众号名称已存在，请填写不同的名称。'),
              field('appid', 'AppID', '公众号开发者 ID'),
              field('secret', 'AppSecret', edit ? '已配置，留空保留原密钥' : '公众号开发者密钥'),
              h('div', { style: { ...row, borderTop: line, paddingTop: 16 } },
                !selected?.source && button('save', '保存账号', duplicate || !credentials || !form.name.trim()),
                button('test', '测试连接', !credentials),
                edit && !selected?.source && button('remove', '移除账号')),
              h('p', { style: hint }, '测试连接只验证微信鉴权。密钥保存在本机当前用户的配置文件中，保存后不回显。')),
          message && h('div', { role: failed ? 'alert' : 'status', style: { fontSize: 14, borderLeft: '3px solid ' + (failed ? '#dc6244' : '#11996d'), paddingLeft: 10 } }, message))
      }
      return {
        inject: ['slots'],
        apply(ctx) {
          if (active.has(ctx)) return
          try {
            ctx.effect(() => {
              const dispose = ctx.slots.inject(slot, () =>
                ctx.slots.register({
                  name: slot, id: id + '-wechat', order: 650, label: () => '微信公众号',
                }, Page))
              active.add(ctx)
              return () => {
                active.delete(ctx)
                dispose()
              }
            }, id)
          } catch (cause) {
            throw new Error(id + ' 公众号设置页注册失败', { cause })
          }
        },
      }
    },
  })
})()
