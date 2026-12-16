window.__ModuleLoader__.load({
  id: 'quota-meter-1.0.0',
  factory(require) {
    const React = require('react')
    const { createPortal } = require('react-dom')
    const { useEffect, useId, useRef, useState, useSyncExternalStore } = React
    const h = React.createElement

    const NS = 'quota-meter'
    const REFRESH_INTERVAL_MS = 60000
    const CONSUME_REFRESH_GAP_MS = 8000

    const EN = {
      'pill.consumption': 'Est. spent {amount}',
      'pill.consumptionPartial': 'Est. spent {amount}*',
      'pill.consumptionUnpriced': 'Est. spent (unpriced)',
      'pill.consumptionUnavailable': 'Est. spent —',
      'pill.partialNote': 'Some tokens used models without a price entry; open the panel for details.',
      'pill.balance': 'Balance {amount}',
      'pill.balanceStale': 'Balance {amount} (stale)',
      'pill.balanceLoading': 'Balance …',
      'pill.balanceUnavailable': 'Balance —',
      'pill.balanceFailed': 'Balance unavailable',
      'dialog.title': 'Session consumption and balance',
      'usage.title': 'Estimated session consumption',
      'usage.breakdown': 'Token breakdown',
      'usage.input': 'Input (uncached)',
      'usage.cacheRead': 'Cache read',
      'usage.cacheWrite': 'Cache write',
      'usage.output': 'Output',
      'usage.total': 'Total',
      'cost.note': 'Estimated from the official DeepSeek price list ({date}, peak and off-peak rates). Actual charges follow the Platform.',
      'cost.scope': 'Excludes subagent child sessions, auxiliary calls without logged usage (such as session titles and DeepSeek web-search requests), and non-model charges, so this can be below the Platform bill.',
      'cost.unpriced': '{tokens} tokens used a model without a price entry and are not included in the estimate.',
      'cost.unavailable': 'Consumption estimate is not available for this session.',
      'usage.compaction': 'Includes {tokens} tokens from compaction summaries, which the built-in usage reading does not include.',
      'balance.title': 'Account balance',
      'balance.total': 'Available credit',
      'balance.recharge': 'Topped-up balance',
      'balance.bonus': 'Granted balance',
      'balance.loading': 'Loading…',
      'balance.signedOut': 'Signed out. Sign in from the account menu at the bottom of the sidebar to show the remaining balance.',
      'balance.unavailable': 'Account balance is not available in this shared view.',
      'balance.failed': 'Could not load the balance.',
      'balance.refreshFailed': 'Refresh failed; showing the last known balance.',
      'action.refresh': 'Refresh',
      'action.refreshing': 'Refreshing…',
      'action.usage': 'View usage on Platform',
      'updated': 'Updated {time}',
    }

    const ZH = {
      'pill.consumption': '本会话消耗 {amount}',
      'pill.consumptionPartial': '本会话消耗 {amount}*',
      'pill.consumptionUnpriced': '本会话消耗 未计价',
      'pill.consumptionUnavailable': '本会话消耗 —',
      'pill.partialNote': '部分 token 使用了未定价模型，打开面板查看详情。',
      'pill.balance': '余额 {amount}',
      'pill.balanceStale': '余额 {amount}（未更新）',
      'pill.balanceLoading': '余额 …',
      'pill.balanceUnavailable': '余额 —',
      'pill.balanceFailed': '余额不可用',
      'dialog.title': '会话消耗与余额',
      'usage.title': '本会话消耗（估算）',
      'usage.breakdown': 'Token 明细',
      'usage.input': '输入（未缓存）',
      'usage.cacheRead': '缓存读取',
      'usage.cacheWrite': '缓存写入',
      'usage.output': '输出',
      'usage.total': '总计',
      'cost.note': '按 DeepSeek 官方价目表（{date}，含峰谷价）估算，实际扣费以平台为准。',
      'cost.scope': '不含子代理子会话、未记录用量的辅助调用（如会话标题生成、DeepSeek 网页搜索请求）以及非模型费用，因此可能低于平台账单。',
      'cost.unpriced': '有 {tokens} tokens 使用了未定价模型，未计入消耗估算。',
      'cost.unavailable': '此会话的消耗估算暂不可用。',
      'usage.compaction': '其中包含 {tokens} tokens 的压缩摘要调用，内置用量读数不含这部分。',
      'balance.title': '账户余额',
      'balance.total': '可用额度',
      'balance.recharge': '充值余额',
      'balance.bonus': '赠金余额',
      'balance.loading': '加载中…',
      'balance.signedOut': '未登录。请在侧边栏底部的账号菜单中登录 DeepSeek 账号后显示剩余额度。',
      'balance.unavailable': '当前共享视图无法读取该账户余额。',
      'balance.failed': '余额加载失败。',
      'balance.refreshFailed': '刷新失败，显示上次获取的余额。',
      'action.refresh': '刷新',
      'action.refreshing': '刷新中…',
      'action.usage': '在平台查看用量',
      'updated': '更新于 {time}',
    }

    const CSS = `
.dshqm-root{display:inline-flex;min-width:0;font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px))}
.dshqm-pill{display:inline-flex;align-items:center;gap:6px;box-sizing:border-box;max-width:100%;padding:1px 8px;border:none;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));font:inherit;font-variant-numeric:tabular-nums;line-height:inherit;white-space:nowrap;cursor:pointer}
.dshqm-pill svg{width:14px;height:14px;flex:none}
button.dshqm-pill[aria-expanded="true"]{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-secondary)}
@media (hover:hover){button.dshqm-pill:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-secondary)}}
.dshqm-label{min-width:0;overflow:hidden;text-overflow:ellipsis}
.dshqm-sep{color:var(--dsw-alias-separator-primary,var(--dsw-alias-border-l2,currentColor));margin:0 6px}
.dshqm-panel{position:fixed;z-index:1100;box-sizing:border-box;width:max-content;min-width:min(320px,calc(100vw - 24px));max-width:min(460px,calc(100vw - 24px));padding:16px;border:0;border-radius:var(--dsw-radius-lg,12px);background:var(--dsw-specific-menu,var(--dsw-alias-bg-overlay,var(--dsw-alias-bg-layer-1,#fff)));backdrop-filter:var(--dsw-menu-backdrop-filter,blur(20px));--dsw-elevation-stroke-color:var(--dsw-alias-border-l1);box-shadow:var(--dsw-elevation-prominent,0 8px 24px rgba(0,0,0,.18));font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);cursor:default;max-height:calc(100dvh - 12px - max(12px,var(--dsh-frame-overlay-top,12px)));overflow-x:hidden;overflow-y:auto;top:max(12px,var(--dsh-frame-overlay-top,12px));bottom:calc(anchor(top) + 8px);left:anchor(left);right:12px;position-area:none;position-try-fallbacks:--dshqm-window,--dshqm-opposite,--dshqm-wide-opposite,--dshqm-tall,--dshqm-viewport;align-self:end;justify-self:start;height:fit-content;min-height:0;margin:0}
.dshqm-panel:focus{outline:none}
.dshqm-head{display:flex;justify-content:space-between;gap:16px;margin-bottom:8px;color:var(--dsw-alias-label-primary);font-weight:500}
.dshqm-head-value, .dshqm-updated{font-variant-numeric:tabular-nums}
.dshqm-rule{margin-bottom:10px;border-top:0.5px solid var(--dsw-alias-border-l2,var(--dsw-alias-border-l1))}
.dshqm-rows{display:grid;grid-template-columns:minmax(92px,auto) minmax(0,1fr);gap:6px 16px;margin:0;color:var(--dsw-alias-label-secondary)}
.dshqm-rows dt,.dshqm-rows dd{min-width:0;margin:0}
.dshqm-rows dd{color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums;text-align:right}
.dshqm-section{margin-top:14px;padding-top:10px;border-top:0.5px solid var(--dsw-alias-border-l1)}
.dshqm-subhead{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:8px;color:var(--dsw-alias-label-primary);font-weight:500}
.dshqm-refresh{appearance:none;border:0;background:transparent;padding:2px 6px;border-radius:var(--dsw-radius-sm,6px);color:var(--dsw-alias-brand-primary);font:inherit;font-weight:500;cursor:pointer}
.dshqm-refresh:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.dshqm-refresh:disabled{color:var(--dsw-alias-label-secondary);cursor:default;opacity:.7}
.dshqm-note{margin:0;color:var(--dsw-alias-label-secondary)}
.dshqm-cost-note{margin:0 0 10px}
.dshqm-compaction-note{margin-top:8px}
.dshqm-warn{margin:8px 0 0;color:var(--dsw-alias-state-warn-primary,var(--dsw-alias-label-primary))}
.dshqm-error{margin:8px 0 0;color:var(--dsw-alias-state-error-primary,var(--dsw-alias-label-primary))}
.dshqm-footer{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:10px;color:var(--dsw-alias-label-secondary)}
.dshqm-link{color:var(--dsw-alias-brand-primary);text-decoration:none}
.dshqm-link:hover{text-decoration:underline}
.dshqm-pill:focus-visible,.dshqm-refresh:focus-visible,.dshqm-link:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
@position-try --dshqm-window{position-area:none;top:max(12px,var(--dsh-frame-overlay-top,12px));bottom:calc(anchor(top) + 8px);left:12px;right:12px;margin:0;align-self:safe end;justify-self:safe end}
@position-try --dshqm-opposite{top:calc(anchor(bottom) + 8px);bottom:12px;align-self:start}
@position-try --dshqm-wide-opposite{top:calc(anchor(bottom) + 8px);bottom:12px;left:12px;right:12px;align-self:start;justify-self:safe end}
@position-try --dshqm-tall{position-area:none;top:max(12px,var(--dsh-frame-overlay-top,12px));bottom:12px;left:anchor(left);right:12px;margin:0;align-self:safe start;justify-self:start}
@position-try --dshqm-viewport{position-area:none;inset:max(12px,var(--dsh-frame-overlay-top,12px)) 12px 12px;margin:0;align-self:safe start;justify-self:safe end}
`

    function parseDecimal(amount) {
      if (typeof amount !== 'string') return null
      const match = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(amount.trim())
      if (match === null) return null
      const intText = match[2] ?? ''
      const fracText = match[3] ?? ''
      if (intText === '' && fracText === '') return null
      const exponent = match[4] === undefined ? 0 : Number.parseInt(match[4], 10)
      if (!Number.isFinite(exponent) || Math.abs(exponent) > 1000) return null
      const sign = match[1] === '-' ? -1 : 1
      const digits = intText + fracText
      let point = intText.length + exponent
      let intPart
      let fracPart
      if (point <= 0) {
        intPart = '0'
        fracPart = '0'.repeat(-point) + digits
      } else if (point >= digits.length) {
        intPart = digits + '0'.repeat(point - digits.length)
        fracPart = ''
      } else {
        intPart = digits.slice(0, point)
        fracPart = digits.slice(point)
      }
      intPart = intPart.replace(/^0+(?=\d)/, '')
      fracPart = fracPart.replace(/0+$/, '')
      if (intPart === '') intPart = '0'
      return { sign, int: intPart, frac: fracPart }
    }

    function groupDigits(text) {
      return text.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
    }

    function formatCents(cents) {
      const whole = cents / 100n
      const fraction = (cents % 100n).toString().padStart(2, '0')
      return `${groupDigits(whole.toString())}.${fraction}`
    }

    function formatBalance(amount, symbol) {
      const parsed = parseDecimal(amount)
      if (parsed === null) return String(amount)
      const { sign, int, frac } = parsed
      if (int === '0' && frac === '') return `${symbol}0.00`
      const frac2 = (frac + '00').slice(0, 2)
      let cents = BigInt(int) * 100n + BigInt(frac2)
      if (sign < 0) {
        if ((frac + '00')[2] >= '5') cents += 1n
        if (cents === 0n) cents = 1n
        return `-${symbol}${formatCents(cents)}`
      }
      if (cents === 0n) return `<${symbol}0.01`
      return `${symbol}${formatCents(cents)}`
    }

    function isPositiveDecimal(amount) {
      const parsed = parseDecimal(amount)
      return parsed !== null && parsed.sign > 0 && !(parsed.int === '0' && parsed.frac === '')
    }

    function currencySymbol(currency) {
      return currency === 'CNY' ? '¥' : currency === 'USD' ? '$' : `${currency} `
    }

    function sumDecimalStrings(amounts) {
      if (!Array.isArray(amounts) || amounts.length === 0) return null
      const parsed = []
      for (const amount of amounts) {
        const value = parseDecimal(amount)
        if (value === null) return null
        parsed.push(value)
      }
      const scale = parsed.reduce((longest, value) => Math.max(longest, value.frac.length), 0)
      let total = 0n
      for (const value of parsed) {
        const digits = value.int + value.frac.padEnd(scale, '0')
        const scaled = BigInt(digits)
        total += value.sign < 0 ? -scaled : scaled
      }
      if (total === 0n) return '0'
      const negative = total < 0n
      const text = (negative ? -total : total).toString().padStart(scale + 1, '0')
      const whole = text.slice(0, text.length - scale).replace(/^0+(?=\d)/, '')
      const fraction = text.slice(text.length - scale).replace(/0+$/, '')
      return `${negative ? '-' : ''}${whole}${fraction === '' ? '' : `.${fraction}`}`
    }

    function positiveBonusWallets(bonusWallets) {
      if (!Array.isArray(bonusWallets)) return []
      return bonusWallets.filter(wallet => wallet !== null && typeof wallet === 'object'
        && typeof wallet.currency === 'string' && typeof wallet.balance === 'string'
        && isPositiveDecimal(wallet.balance))
    }

    function walletCurrencyTotals(wallets, bonusWallets) {
      const recharge = Array.isArray(wallets) ? wallets : []
      const bonus = positiveBonusWallets(bonusWallets)
      const groups = new Map()
      const ensure = (currency) => {
        if (!groups.has(currency)) groups.set(currency, { recharge: [], bonus: [] })
        return groups.get(currency)
      }
      for (const wallet of recharge) {
        if (wallet === null || typeof wallet !== 'object') continue
        if (typeof wallet.currency !== 'string' || typeof wallet.balance !== 'string') continue
        ensure(wallet.currency).recharge.push(wallet.balance)
      }
      for (const wallet of bonus) ensure(wallet.currency).bonus.push(wallet.balance)
      const totals = []
      for (const [currency, group] of groups) {
        const total = sumDecimalStrings([...group.recharge, ...group.bonus])
        if (total === null) continue
        totals.push({
          currency,
          total,
          recharge: group.recharge.length > 0 ? sumDecimalStrings(group.recharge) : null,
          bonus: group.bonus.length > 0 ? sumDecimalStrings(group.bonus) : null,
        })
      }
      return totals
    }

    function formatCurrencyTotals(totals, field) {
      return totals
        .map(entry => entry[field] === null || entry[field] === undefined
          ? ''
          : formatBalance(entry[field], currencySymbol(entry.currency)))
        .filter(text => text !== '')
        .join('  ')
    }

    function approxAmount(text) {
      return text.startsWith('<') ? text : `≈${text}`
    }

    function walletCurrency(snapshot) {
      const wallets = []
      if (Array.isArray(snapshot.wallets)) wallets.push(...snapshot.wallets)
      if (Array.isArray(snapshot.bonusWallets)) wallets.push(...snapshot.bonusWallets)
      let first = null
      for (const wallet of wallets) {
        if (wallet === null || typeof wallet !== 'object') continue
        if (wallet.currency !== 'CNY' && wallet.currency !== 'USD') continue
        if (first === null) first = wallet.currency
        if (typeof wallet.balance === 'string' && isPositiveDecimal(wallet.balance)) return wallet.currency
      }
      return first
    }

    function formatCostAmount(cost, currency) {
      if (cost === undefined || cost === null) return null
      const raw = currency === 'USD' ? cost.usd : cost.cny
      return typeof raw === 'string'
        ? formatBalance(raw, currency === 'USD' ? '$' : '¥')
        : null
    }

    function formatExact(value) {
      const number = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0
      try { return number.toLocaleString() } catch (_error) { return String(number) }
    }

    function formatClock(ms) {
      try {
        return new Date(ms).toLocaleTimeString(undefined, {
          hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
        })
      } catch (_error) {
        return new Date(ms).toLocaleTimeString()
      }
    }

    function clientVersion() {
      const boot = globalThis.__DSH_BOOT__
      if (boot !== null && typeof boot === 'object' && boot.release !== null && typeof boot.release === 'object'
        && typeof boot.release.version === 'string' && boot.release.version !== '') return boot.release.version
      const env = globalThis.process?.env
      if (env !== undefined && typeof env.DSH_CLIENT_VERSION === 'string' && env.DSH_CLIENT_VERSION !== '') {
        return env.DSH_CLIENT_VERSION
      }
      return '0.0.0'
    }

    function readLocale(ctx) {
      try {
        const snapshot = ctx.locale.getSnapshot()
        return typeof snapshot.active === 'string' && snapshot.active !== '' ? snapshot.active : 'en'
      } catch (_error) {
        return 'en'
      }
    }

    function createBalanceTracker(ctx) {
      let state = {
        status: 'unavailable',
        wallets: null,
        bonusWallets: null,
        links: null,
        updatedAt: null,
        refreshing: false,
        error: false,
      }
      const listeners = new Set()
      let active = false
      let generation = 0
      let inFlight = null
      let pending = false
      let pollTimer = null
      let consumeTimer = null
      let lastConsumption = 0
      let lastRequestAt = 0

      const publish = (patch) => {
        state = { ...state, ...patch }
        for (const listener of [...listeners]) listener()
      }

      const getSnapshot = () => state
      const subscribe = (listener) => {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      }

      const metadata = () => ({
        version: clientVersion(),
        locale: readLocale(ctx),
        timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60,
      })

      async function run(gen) {
        let links = state.links
        try {
          const stateResult = await ctx.remote.account.getState()
          if (!active || gen !== generation) return
          if (stateResult === null || typeof stateResult !== 'object' || stateResult.ok !== true) {
            throw new Error('account state request failed')
          }
          const view = stateResult.value
          if (view !== null && typeof view === 'object' && view.links !== undefined) links = view.links
          if (view === null || typeof view !== 'object' || view.status !== 'credential-stored') {
            publish({
              status: 'signed-out', wallets: null, bonusWallets: null, links,
              updatedAt: Date.now(), error: false,
            })
            return
          }
          const balanceResult = await ctx.remote.account.getBalance(metadata())
          if (!active || gen !== generation) return
          if (balanceResult === null || typeof balanceResult !== 'object' || balanceResult.ok !== true) {
            throw new Error('account balance request failed')
          }
          const balance = balanceResult.value
          if (balance === null) {
            publish({
              status: 'signed-out', wallets: null, bonusWallets: null, links,
              updatedAt: Date.now(), error: false,
            })
            return
          }
          if (balance.status === 'failed') {
            if (state.wallets !== null) {
              publish({ status: 'ready', links, error: true })
            } else {
              publish({ status: 'failed', links, error: false })
            }
            return
          }
          publish({
            status: 'ready',
            wallets: Array.isArray(balance.value) ? balance.value : [],
            bonusWallets: Array.isArray(balance.bonusWallets) ? balance.bonusWallets : [],
            links,
            updatedAt: Date.now(),
            error: false,
          })
        } catch (_error) {
          if (!active || gen !== generation) return
          if (state.wallets !== null) {
            publish({ status: 'ready', links, error: true })
          } else {
            publish({ status: 'failed', links, error: false })
          }
        } finally {
          if (active && gen === generation) publish({ refreshing: false })
        }
      }

      function refresh() {
        if (!active) return Promise.resolve()
        if (inFlight !== null) {
          pending = true
          return inFlight
        }
        const gen = generation
        lastRequestAt = Date.now()
        publish({ refreshing: true })
        const request = run(gen)
        inFlight = request
        void request.finally(() => {
          if (inFlight === request) inFlight = null
          if (active && gen === generation && pending) {
            pending = false
            void refresh()
          }
        })
        return request
      }

      function scheduleConsumptionRefresh() {
        if (consumeTimer !== null) return
        const wait = Math.max(0, CONSUME_REFRESH_GAP_MS - (Date.now() - lastRequestAt))
        consumeTimer = setTimeout(() => {
          consumeTimer = null
          if (active) void refresh()
        }, wait)
      }

      function noteConsumption(total) {
        if (!active || !Number.isFinite(total) || total <= 0) return
        if (total === lastConsumption) return
        lastConsumption = total
        scheduleConsumptionRefresh()
      }

      function activate() {
        if (active) return () => {}
        active = true
        generation += 1
        publish({ status: state.wallets === null ? 'loading' : 'ready' })
        void refresh()
        pollTimer = setInterval(() => { if (active) void refresh() }, REFRESH_INTERVAL_MS)
        return () => {
          if (!active) return
          active = false
          generation += 1
          if (pollTimer !== null) { clearInterval(pollTimer); pollTimer = null }
          if (consumeTimer !== null) { clearTimeout(consumeTimer); consumeTimer = null }
          inFlight = null
          pending = false
          lastConsumption = 0
          lastRequestAt = 0
          publish({
            status: 'unavailable', wallets: null, bonusWallets: null, links: null,
            updatedAt: null, refreshing: false, error: false,
          })
        }
      }

      return { getSnapshot, subscribe, activate, refresh, noteConsumption }
    }

    function useDialogSeat() {
      const [open, setOpen] = useState(false)
      const rootRef = useRef(null)
      const panelRef = useRef(null)
      const triggerRef = useRef(null)
      const id = useId().replace(/[^\w-]/g, '')
      const anchorName = `--dshqm-${id}`
      const panelId = `dshqm-panel-${id}`

      useEffect(() => {
        if (!open) return undefined
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return
          setOpen(false)
          triggerRef.current?.focus()
        }
        const onPointer = (event) => {
          const target = event.target
          if (!(target instanceof Node)) return
          if (rootRef.current?.contains(target) === true) return
          if (panelRef.current?.contains(target) === true) return
          setOpen(false)
        }
        document.addEventListener('keydown', onKeyDown)
        document.addEventListener('pointerdown', onPointer, true)
        document.addEventListener('click', onPointer, true)
        panelRef.current?.focus({ preventScroll: true })
        return () => {
          document.removeEventListener('keydown', onKeyDown)
          document.removeEventListener('pointerdown', onPointer, true)
          document.removeEventListener('click', onPointer, true)
        }
      }, [open])

      return { open, setOpen, rootRef, panelRef, triggerRef, anchorName, panelId }
    }

    function MeterIcon() {
      return h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true, focusable: 'false' },
        h('rect', {
          x: 2.2, y: 4.4, width: 11.6, height: 8.4, rx: 2,
          fill: 'none', stroke: 'currentColor', strokeWidth: 1.4,
        }),
        h('path', {
          d: 'M2.6 6.4c0-1.1.9-2 2-2h6.8',
          fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round',
        }),
        h('circle', { cx: 11.3, cy: 8.6, r: 1.25, fill: 'currentColor' }),
      )
    }

    function QuotaMeterPill({ t, useProjection, tracker }) {
      const cost = useProjection('quotaMeterCost')
      const tokenUsage = useProjection('tokenUsage')
      const snapshot = useSyncExternalStore(tracker.subscribe, tracker.getSnapshot, tracker.getSnapshot)
      const seat = useDialogSeat()
      const tokens = cost ?? tokenUsage
      const uncached = tokens !== undefined && Number.isFinite(tokens.uncachedInputTokens) ? tokens.uncachedInputTokens : 0
      const cacheRead = tokens !== undefined && Number.isFinite(tokens.cacheReadTokens) ? tokens.cacheReadTokens : 0
      const cacheWrite = tokens !== undefined && Number.isFinite(tokens.cacheWriteTokens) ? tokens.cacheWriteTokens : 0
      const output = tokens !== undefined && Number.isFinite(tokens.outputTokens) ? tokens.outputTokens : 0
      const total = uncached + cacheRead + cacheWrite + output
      const tokenUsageTotal = tokenUsage === undefined
        ? null
        : (Number.isFinite(tokenUsage.uncachedInputTokens) ? tokenUsage.uncachedInputTokens : 0)
          + (Number.isFinite(tokenUsage.outputTokens) ? tokenUsage.outputTokens : 0)
          + (Number.isFinite(tokenUsage.cacheReadTokens) ? tokenUsage.cacheReadTokens : 0)
          + (Number.isFinite(tokenUsage.cacheWriteTokens) ? tokenUsage.cacheWriteTokens : 0)
      const extraTokens = cost !== undefined && tokenUsageTotal !== null
        ? Math.max(0, total - tokenUsageTotal)
        : 0

      useEffect(() => {
        tracker.noteConsumption(total)
      }, [tracker, total])

      const currencyTotals = walletCurrencyTotals(snapshot.wallets, snapshot.bonusWallets)
      const totalBalanceText = formatCurrencyTotals(currencyTotals, 'total')
      const rechargeText = formatCurrencyTotals(currencyTotals, 'recharge')
      const bonusText = formatCurrencyTotals(currencyTotals, 'bonus')

      const costCurrency = walletCurrency(snapshot)
      let costText = null
      if (cost !== undefined) {
        if (costCurrency !== null) {
          costText = formatCostAmount(cost, costCurrency)
        } else {
          const values = [formatCostAmount(cost, 'CNY'), formatCostAmount(cost, 'USD')]
            .filter(text => text !== null)
          costText = values.length > 0 ? values.join(' / ') : null
        }
      }
      const pricedTokens = cost !== undefined && Number.isFinite(cost.pricedTokens) ? cost.pricedTokens : 0
      const unpricedTokens = cost !== undefined && Number.isFinite(cost.unpricedTokens) ? cost.unpricedTokens : 0
      const hasUnpriced = cost !== undefined && unpricedTokens > 0
      const unpricedOnly = hasUnpriced && pricedTokens === 0
      const approx = costText === null ? '—' : approxAmount(costText)
      const costHeadline = cost === undefined || unpricedOnly ? '—' : approx

      let consumptionLabel
      if (cost === undefined) {
        consumptionLabel = t('pill.consumptionUnavailable')
      } else if (unpricedOnly) {
        consumptionLabel = t('pill.consumptionUnpriced')
      } else {
        consumptionLabel = t(hasUnpriced ? 'pill.consumptionPartial' : 'pill.consumption', { amount: approx })
      }
      let balanceLabel
      if (snapshot.status === 'ready') {
        if (totalBalanceText !== '') {
          balanceLabel = t(snapshot.error === true ? 'pill.balanceStale' : 'pill.balance', { amount: totalBalanceText })
        } else {
          balanceLabel = t('pill.balanceUnavailable')
        }
      } else if (snapshot.status === 'loading' || snapshot.status === 'idle') {
        balanceLabel = t('pill.balanceLoading')
      } else if (snapshot.status === 'failed') {
        balanceLabel = t('pill.balanceFailed')
      } else {
        balanceLabel = t('pill.balanceUnavailable')
      }
      const reading = `${consumptionLabel} · ${balanceLabel}`
      const accessibleReading = hasUnpriced ? `${reading} · ${t('pill.partialNote')}` : reading

      let balanceBody
      if (snapshot.status === 'loading' || snapshot.status === 'idle') {
        balanceBody = h('p', { className: 'dshqm-note' }, t('balance.loading'))
      } else if (snapshot.status === 'signed-out') {
        balanceBody = h('p', { className: 'dshqm-note' }, t('balance.signedOut'))
      } else if (snapshot.status === 'unavailable') {
        balanceBody = h('p', { className: 'dshqm-note' }, t('balance.unavailable'))
      } else if (snapshot.status === 'failed') {
        balanceBody = h('p', { className: 'dshqm-error', role: 'status' }, t('balance.failed'))
      } else {
        const rows = [
          h('dt', { key: 'total-label' }, t('balance.total')),
          h('dd', { key: 'total-value' }, totalBalanceText !== '' ? totalBalanceText : '—'),
          h('dt', { key: 'recharge-label' }, t('balance.recharge')),
          h('dd', { key: 'recharge-value' }, rechargeText !== '' ? rechargeText : '—'),
        ]
        if (bonusText !== '') {
          rows.push(
            h('dt', { key: 'bonus-label' }, t('balance.bonus')),
            h('dd', { key: 'bonus-value' }, bonusText),
          )
        }
        balanceBody = h('div', null,
          h('dl', { className: 'dshqm-rows' }, rows),
          snapshot.error === true
            ? h('p', { className: 'dshqm-error', role: 'status' }, t('balance.refreshFailed'))
            : null,
        )
      }

      const footerChildren = []
      if (snapshot.status === 'ready' && snapshot.updatedAt !== null) {
        footerChildren.push(h('span', { className: 'dshqm-updated', key: 'updated' },
          t('updated', { time: formatClock(snapshot.updatedAt) })))
      }
      if ((snapshot.status === 'ready' || snapshot.status === 'failed')
        && snapshot.links !== null && snapshot.links !== undefined
        && typeof snapshot.links.usageUrl === 'string' && snapshot.links.usageUrl !== '') {
        footerChildren.push(h('a', {
          key: 'usage',
          className: 'dshqm-link',
          href: snapshot.links.usageUrl,
          target: '_blank',
          rel: 'noreferrer',
        }, t('action.usage')))
      }
      const footer = footerChildren.length > 0
        ? h('div', { className: 'dshqm-footer' }, footerChildren)
        : null

      const dialog = h('div', {
        ref: seat.panelRef,
        id: seat.panelId,
        tabIndex: -1,
        className: 'dshqm-panel',
        role: 'dialog',
        'aria-label': t('dialog.title'),
        style: { positionAnchor: seat.anchorName },
      },
        h('div', { className: 'dshqm-head' },
          h('span', null, t('usage.title')),
          h('span', { className: 'dshqm-head-value' }, costHeadline),
        ),
        h('div', { className: 'dshqm-rule', 'aria-hidden': true }),
        cost === undefined
          ? h('p', { className: 'dshqm-warn', role: 'status' }, t('cost.unavailable'))
          : h('p', { className: 'dshqm-note dshqm-cost-note' },
              t('cost.note', { date: String(cost.priceDate ?? '') }),
              h('br'),
              t('cost.scope')),
        hasUnpriced
          ? h('p', { className: 'dshqm-warn', role: 'status' },
              t('cost.unpriced', { tokens: formatExact(unpricedTokens) }))
          : null,
        h('div', { className: 'dshqm-subhead' },
          h('span', null, t('usage.breakdown')),
        ),
        h('dl', { className: 'dshqm-rows' },
          h('dt', null, t('usage.input')),
          h('dd', null, formatExact(uncached)),
          h('dt', null, t('usage.cacheRead')),
          h('dd', null, formatExact(cacheRead)),
          h('dt', null, t('usage.cacheWrite')),
          h('dd', null, formatExact(cacheWrite)),
          h('dt', null, t('usage.output')),
          h('dd', null, formatExact(output)),
          h('dt', null, t('usage.total')),
          h('dd', null, formatExact(total)),
        ),
        extraTokens > 0
          ? h('p', { className: 'dshqm-note dshqm-compaction-note' },
              t('usage.compaction', { tokens: formatExact(extraTokens) }))
          : null,
        h('div', { className: 'dshqm-section' },
          h('div', { className: 'dshqm-subhead' },
            h('span', null, t('balance.title')),
            h('button', {
              type: 'button',
              className: 'dshqm-refresh',
              disabled: snapshot.refreshing === true
                || snapshot.status === 'unavailable' || snapshot.status === 'idle',
              onClick: () => { void tracker.refresh() },
            }, snapshot.refreshing === true ? t('action.refreshing') : t('action.refresh')),
          ),
          balanceBody,
        ),
        footer,
      )

      return h(React.Fragment, null,
        h('span', {
          ref: seat.rootRef,
          className: 'dshqm-root',
          style: { anchorName: seat.anchorName },
        },
          h('button', {
            ref: seat.triggerRef,
            type: 'button',
            className: 'dshqm-pill',
            'aria-haspopup': 'dialog',
            'aria-expanded': seat.open,
            'aria-controls': seat.panelId,
            'aria-label': accessibleReading,
            title: accessibleReading,
            onClick: () => { seat.setOpen(!seat.open) },
          },
            MeterIcon(),
            h('span', { className: 'dshqm-label' }, consumptionLabel),
            h('span', { className: 'dshqm-sep', 'aria-hidden': true }, '·'),
            h('span', { className: 'dshqm-label' }, balanceLabel),
          ),
          h('style', null, CSS),
        ),
        seat.open ? createPortal(dialog, document.body) : null,
      )
    }

    return {
      inject: ['slots', 'locale', 'remote', 'remote.account', 'remoteAccess'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { en: EN, zh: ZH }), 'quota-meter: dictionaries')
        const tracker = createBalanceTracker(ctx)
        ctx.effect(() => {
          const offChange = ctx.on('account-ui/change', () => { void tracker.refresh() })
          const offRefresh = ctx.on('account-ui/refresh', () => { void tracker.refresh() })
          return () => {
            offChange()
            offRefresh()
          }
        }, 'quota-meter: account events')
        ctx.remoteAccess.whenAccess('account/watch', () => tracker.activate())
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'quota-meter',
          order: 2,
          locale: NS,
          inject: () => ({ tracker }),
        }, QuotaMeterPill))
      },
    }
  },
})
