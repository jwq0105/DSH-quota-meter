/**
 * Estimated consumed balance for one Session, derived from provider-reported
 * token usage and the official DeepSeek price card.
 *
 * Prices are official CNY/USD list prices per 1M tokens, checked on
 * 2026-12-16 at:
 * - https://api-docs.deepseek.com/zh-cn/quick_start/pricing
 * - https://api-docs.deepseek.com/quick_start/pricing
 *
 * Rates below are nanocurrency units per token: a price of X per 1M tokens
 * becomes X * 1000 such units per token. This keeps every sample an exact
 * safe integer for all published prices (at most three decimal places).
 * Peak windows are Beijing time (UTC+8) Mon-Fri 09:00-12:00 and 14:00-18:00,
 * excluding mainland China's official public holidays. All other time,
 * including weekends and holidays, is off-peak.
 */

const PRICE_DATE = '2026-12-16'
// Cached states use this revision. The numeric price date makes a price update
// invalidate old totals; bump STATE_REVISION for fold or holiday changes.
const STATE_REVISION = 1
const STATE_VERSION = Number(PRICE_DATE.split('-').join('')) * 100 + STATE_REVISION

function rates(hitOffPeak, hitPeak, missOffPeak, missPeak, outputOffPeak, outputPeak) {
  return {
    hit: [hitOffPeak, hitPeak],
    miss: [missOffPeak, missPeak],
    output: [outputOffPeak, outputPeak],
  }
}

const FLASH_PRICES = {
  CNY: rates(20, 40, 1000, 2000, 4000, 8000),
  USD: rates(3, 6, 150, 300, 600, 1200),
}

const PRICES = {
  CNY: {
    'deepseek-flash': FLASH_PRICES.CNY,
    'deepseek-v4-flash': FLASH_PRICES.CNY,
    'deepseek-v4-flash-vision-exp': FLASH_PRICES.CNY,
    'deepseek-v4-pro': rates(150, 300, 4500, 9000, 13500, 27000),
  },
  USD: {
    'deepseek-flash': FLASH_PRICES.USD,
    'deepseek-v4-flash': FLASH_PRICES.USD,
    'deepseek-v4-flash-vision-exp': FLASH_PRICES.USD,
    'deepseek-v4-pro': rates(22, 44, 660, 1320, 1980, 3960),
  },
}

const DEEPSEEK_PROVIDERS = new Set(['deepseek-account', 'deepseek-official'])

/**
 * Mainland China holiday periods announced by the State Council for
 * 2024-2027 (inclusive). Sources:
 * - https://www.gov.cn/zhengce/content/202310/content_6911527.htm
 * - https://www.gov.cn/zhengce/content/202411/content_6986382.htm
 * - https://www.gov.cn/zhengce/zhengceku/202511/content_7047091.htm
 * - https://www.gov.cn/zhengce/zhengceku/202611/content_7085102.htm
 */
const HOLIDAY_RANGES = [
  ['2024-01-01', '2024-01-01'],
  ['2024-02-10', '2024-02-17'],
  ['2024-04-04', '2024-04-06'],
  ['2024-05-01', '2024-05-05'],
  ['2024-06-10', '2024-06-10'],
  ['2024-09-15', '2024-09-17'],
  ['2024-10-01', '2024-10-07'],
  ['2025-01-01', '2025-01-01'],
  ['2025-01-28', '2025-02-04'],
  ['2025-04-04', '2025-04-06'],
  ['2025-05-01', '2025-05-05'],
  ['2025-05-31', '2025-06-02'],
  ['2025-10-01', '2025-10-08'],
  ['2026-01-01', '2026-01-03'],
  ['2026-02-15', '2026-02-23'],
  ['2026-04-04', '2026-04-06'],
  ['2026-05-01', '2026-05-05'],
  ['2026-06-19', '2026-06-21'],
  ['2026-09-25', '2026-09-27'],
  ['2026-10-01', '2026-10-07'],
  ['2027-01-01', '2027-01-03'],
  ['2027-02-05', '2027-02-13'],
  ['2027-04-03', '2027-04-05'],
  ['2027-05-01', '2027-05-05'],
  ['2027-06-09', '2027-06-09'],
  ['2027-09-15', '2027-09-15'],
  ['2027-10-01', '2027-10-07'],
]

function expandHolidayRanges(ranges) {
  const days = new Set()
  for (const [start, end] of ranges) {
    const first = Date.parse(`${start}T00:00:00Z`)
    const last = Date.parse(`${end}T00:00:00Z`)
    if (!Number.isFinite(first) || !Number.isFinite(last) || first > last) continue
    for (let day = first; day <= last; day += 86400000) {
      days.add(new Date(day).toISOString().slice(0, 10))
    }
  }
  return days
}

const HOLIDAYS = expandHolidayRanges(HOLIDAY_RANGES)

function isPeakTime(ms) {
  if (!Number.isFinite(ms)) return false
  // Beijing has no daylight saving time, so UTC+8 is exact.
  const date = new Date(ms + 8 * 60 * 60 * 1000)
  const weekday = date.getUTCDay()
  if (weekday === 0 || weekday === 6) return false
  if (HOLIDAYS.has(date.toISOString().slice(0, 10))) return false
  const minutes = date.getUTCHours() * 60 + date.getUTCMinutes()
  return (minutes >= 9 * 60 && minutes < 12 * 60)
    || (minutes >= 14 * 60 && minutes < 18 * 60)
}

function normalizeUsage(usage) {
  if (usage === null || typeof usage !== 'object') return null
  const count = (value) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    ? value
    : 0
  return {
    uncachedInputTokens: count(usage.inputTokens),
    outputTokens: count(usage.outputTokens),
    cacheReadTokens: count(usage.cacheReadTokens),
    cacheWriteTokens: count(usage.cacheWriteTokens),
  }
}

function usageFromStream(stream) {
  if (!Array.isArray(stream)) return null
  for (let index = stream.length - 1; index >= 0; index -= 1) {
    const record = stream[index]
    if (record !== null && typeof record === 'object' && record.type === 'chunk'
      && record.chunk !== null && typeof record.chunk === 'object'
      && record.chunk.type === 'usage') {
      return normalizeUsage(record.chunk.usage)
    }
  }
  return null
}

function usageFor(event) {
  if (event.type === 'assistant/message') {
    if (event.data.usage !== undefined) {
      const usage = normalizeUsage(event.data.usage)
      if (usage !== null) return usage
    }
    return usageFromStream(event.data.stream)
  }
  if (event.type === 'assistant/attempt') return usageFromStream(event.data.stream)
  return null
}

function routeOf(provider, model) {
  if (typeof provider !== 'string' || provider === '') return null
  if (typeof model !== 'string' || model === '') return null
  return { provider, model }
}

function routeFromHeader(data) {
  const config = data !== null && typeof data === 'object' && data.header !== null && typeof data.header === 'object'
    ? data.header.config
    : undefined
  if (config === null || typeof config !== 'object') return null
  return routeOf(config.provider, config.model)
}

function routeFromMessage(message) {
  const source = message !== null && typeof message === 'object' ? message.source : undefined
  if (source === null || typeof source !== 'object') return null
  return routeOf(source.provider, source.model)
}

function routeFromCompaction(data) {
  if (data === null || typeof data !== 'object') return null
  return routeOf(data.provider, data.model)
}

function ratesFor(route) {
  if (route === null || !DEEPSEEK_PROVIDERS.has(route.provider)) return null
  const cny = PRICES.CNY[route.model]
  const usd = PRICES.USD[route.model]
  if (cny === undefined || usd === undefined) return null
  return { cny, usd }
}

function tokenTotal(usage) {
  return usage.uncachedInputTokens + usage.outputTokens + usage.cacheReadTokens + usage.cacheWriteTokens
}

function sampleFromUsage(usage, route, timeMs) {
  const totalTokens = tokenTotal(usage)
  const rates = ratesFor(route)
  if (rates === null) {
    return {
      ...usage,
      cnyNanos: 0,
      usdNanos: 0,
      pricedTokens: 0,
      unpricedTokens: totalTokens,
    }
  }
  const band = isPeakTime(timeMs) ? 1 : 0
  // DeepSeek bills every non-cached input token (including cache writes) at
  // the cache-miss rate; cache reads use the cache-hit rate.
  const missTokens = usage.uncachedInputTokens + usage.cacheWriteTokens
  const cnyNanos = missTokens * rates.cny.miss[band]
    + usage.cacheReadTokens * rates.cny.hit[band]
    + usage.outputTokens * rates.cny.output[band]
  const usdNanos = missTokens * rates.usd.miss[band]
    + usage.cacheReadTokens * rates.usd.hit[band]
    + usage.outputTokens * rates.usd.output[band]
  return {
    ...usage,
    cnyNanos,
    usdNanos,
    pricedTokens: totalTokens,
    unpricedTokens: 0,
  }
}

function nanosToAmount(nanos) {
  if (!Number.isFinite(nanos) || nanos <= 0) return '0'
  const whole = Math.floor(nanos / 1000000000)
  const fraction = String(Math.round(nanos % 1000000000)).padStart(9, '0').replace(/0+$/, '')
  return fraction === '' ? String(whole) : `${whole}.${fraction}`
}

function makeView(totals) {
  return {
    cny: nanosToAmount(totals.cnyNanos),
    usd: nanosToAmount(totals.usdNanos),
    pricedTokens: totals.pricedTokens,
    unpricedTokens: totals.unpricedTokens,
    uncachedInputTokens: totals.uncachedInputTokens,
    outputTokens: totals.outputTokens,
    cacheReadTokens: totals.cacheReadTokens,
    cacheWriteTokens: totals.cacheWriteTokens,
    totalTokens: totals.uncachedInputTokens + totals.outputTokens
      + totals.cacheReadTokens + totals.cacheWriteTokens,
    priceDate: PRICE_DATE,
  }
}

function totalsOf(state) {
  return {
    cnyNanos: state.cnyNanos,
    usdNanos: state.usdNanos,
    pricedTokens: state.pricedTokens,
    unpricedTokens: state.unpricedTokens,
    uncachedInputTokens: state.uncachedInputTokens,
    outputTokens: state.outputTokens,
    cacheReadTokens: state.cacheReadTokens,
    cacheWriteTokens: state.cacheWriteTokens,
  }
}

function sameTotals(left, right) {
  return left.cnyNanos === right.cnyNanos
    && left.usdNanos === right.usdNanos
    && left.pricedTokens === right.pricedTokens
    && left.unpricedTokens === right.unpricedTokens
    && left.uncachedInputTokens === right.uncachedInputTokens
    && left.outputTokens === right.outputTokens
    && left.cacheReadTokens === right.cacheReadTokens
    && left.cacheWriteTokens === right.cacheWriteTokens
}

function withTotals(state, totals, last) {
  const view = sameTotals(totalsOf(state), totals) ? state.view : makeView(totals)
  return { ...state, ...totals, last, view }
}

function replaceSample(state, previous, sample) {
  const totals = totalsOf(state)
  if (previous !== null) {
    totals.cnyNanos -= previous.cnyNanos
    totals.usdNanos -= previous.usdNanos
    totals.pricedTokens -= previous.pricedTokens
    totals.unpricedTokens -= previous.unpricedTokens
    totals.uncachedInputTokens -= previous.uncachedInputTokens
    totals.outputTokens -= previous.outputTokens
    totals.cacheReadTokens -= previous.cacheReadTokens
    totals.cacheWriteTokens -= previous.cacheWriteTokens
  }
  totals.cnyNanos += sample.cnyNanos
  totals.usdNanos += sample.usdNanos
  totals.pricedTokens += sample.pricedTokens
  totals.unpricedTokens += sample.unpricedTokens
  totals.uncachedInputTokens += sample.uncachedInputTokens
  totals.outputTokens += sample.outputTokens
  totals.cacheReadTokens += sample.cacheReadTokens
  totals.cacheWriteTokens += sample.cacheWriteTokens
  return totals
}

function initialState() {
  const totals = {
    cnyNanos: 0,
    usdNanos: 0,
    pricedTokens: 0,
    unpricedTokens: 0,
    uncachedInputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
  }
  return { ...totals, last: null, route: null, view: makeView(totals) }
}

function applyCost(state, event) {
  switch (event.type) {
    case 'request/header': {
      const route = routeFromHeader(event.data)
      if (route === null) return state
      if (state.route !== null
        && state.route.provider === route.provider
        && state.route.model === route.model) return state
      return { ...state, route }
    }
    case 'llm/retry-started': {
      const data = event.data
      if (state.last === null || data === null || typeof data !== 'object') return state
      if (state.last.turn !== data.turn || state.last.step !== data.step) return state
      return { ...state, last: null }
    }
    case 'assistant/message':
    case 'assistant/attempt': {
      const data = event.data
      if (data === null || typeof data !== 'object') return state
      if (!Number.isSafeInteger(data.turn) || !Number.isSafeInteger(data.step)) return state
      const usage = usageFor(event)
      if (usage === null) return state
      const route = event.type === 'assistant/message'
        ? (routeFromMessage(data.message) ?? state.route)
        : state.route
      const sample = sampleFromUsage(usage, route, event.time)
      const previous = state.last !== null
        && state.last.turn === data.turn
        && state.last.step === data.step
        ? state.last
        : null
      const totals = replaceSample(state, previous, sample)
      const last = {
        turn: data.turn,
        step: data.step,
        cnyNanos: sample.cnyNanos,
        usdNanos: sample.usdNanos,
        pricedTokens: sample.pricedTokens,
        unpricedTokens: sample.unpricedTokens,
        uncachedInputTokens: sample.uncachedInputTokens,
        outputTokens: sample.outputTokens,
        cacheReadTokens: sample.cacheReadTokens,
        cacheWriteTokens: sample.cacheWriteTokens,
      }
      return withTotals(state, totals, last)
    }
    case 'compaction/summary': {
      const data = event.data
      if (data === null || typeof data !== 'object') return state
      const usage = normalizeUsage(data.usage)
      if (usage === null) return state
      const route = routeFromCompaction(data) ?? state.route
      const sample = sampleFromUsage(usage, route, event.time)
      const totals = replaceSample(state, null, sample)
      return withTotals(state, totals, state.last)
    }
    default:
      return state
  }
}

function expectRecord(value, label) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object`)
  }
  return value
}

function expectTokenCount(value, label) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new TypeError(`${label} must be a non-negative safe integer`)
  }
  return value
}

function expectString(value, label) {
  if (typeof value !== 'string') throw new TypeError(`${label} must be a string`)
  return value
}

function parseTotalFields(record) {
  return {
    cnyNanos: expectTokenCount(record.cnyNanos, 'cnyNanos'),
    usdNanos: expectTokenCount(record.usdNanos, 'usdNanos'),
    pricedTokens: expectTokenCount(record.pricedTokens, 'pricedTokens'),
    unpricedTokens: expectTokenCount(record.unpricedTokens, 'unpricedTokens'),
    uncachedInputTokens: expectTokenCount(record.uncachedInputTokens, 'uncachedInputTokens'),
    outputTokens: expectTokenCount(record.outputTokens, 'outputTokens'),
    cacheReadTokens: expectTokenCount(record.cacheReadTokens, 'cacheReadTokens'),
    cacheWriteTokens: expectTokenCount(record.cacheWriteTokens, 'cacheWriteTokens'),
  }
}

function parseState(value) {
  const record = expectRecord(value, 'quotaMeterCost state')
  const totals = parseTotalFields(record)
  let last = null
  if (record.last !== null) {
    const entry = expectRecord(record.last, 'quotaMeterCost last')
    last = {
      turn: expectTokenCount(entry.turn, 'last.turn'),
      step: expectTokenCount(entry.step, 'last.step'),
      ...parseTotalFields(entry),
    }
  }
  let route = null
  if (record.route !== null) {
    const entry = expectRecord(record.route, 'quotaMeterCost route')
    route = {
      provider: expectString(entry.provider, 'route.provider'),
      model: expectString(entry.model, 'route.model'),
    }
  }
  return { ...totals, last, route, view: makeView(totals) }
}

function parseView(value) {
  const record = expectRecord(value, 'quotaMeterCost view')
  const view = {
    cny: expectString(record.cny, 'view.cny'),
    usd: expectString(record.usd, 'view.usd'),
    priceDate: expectString(record.priceDate, 'view.priceDate'),
    pricedTokens: expectTokenCount(record.pricedTokens, 'view.pricedTokens'),
    unpricedTokens: expectTokenCount(record.unpricedTokens, 'view.unpricedTokens'),
    uncachedInputTokens: expectTokenCount(record.uncachedInputTokens, 'view.uncachedInputTokens'),
    outputTokens: expectTokenCount(record.outputTokens, 'view.outputTokens'),
    cacheReadTokens: expectTokenCount(record.cacheReadTokens, 'view.cacheReadTokens'),
    cacheWriteTokens: expectTokenCount(record.cacheWriteTokens, 'view.cacheWriteTokens'),
    totalTokens: expectTokenCount(record.totalTokens, 'view.totalTokens'),
  }
  const total = view.uncachedInputTokens + view.outputTokens + view.cacheReadTokens + view.cacheWriteTokens
  if (view.totalTokens !== total) throw new TypeError('view.totalTokens must equal the four token buckets')
  return view
}

const stateSchema = { parse: parseState }
const viewSchema = { parse: parseView }

export const quotaMeterCostProjection = {
  key: 'quotaMeterCost',
  stateVersion: STATE_VERSION,
  stateSchema,
  init: () => initialState(),
  apply: applyCost,
  wire: {
    viewSchema,
    view: (state) => state.view,
    summary: false,
  },
}
