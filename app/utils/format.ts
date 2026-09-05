const priceFormatters = new Map<number, Intl.NumberFormat>()
const amountFormatters = new Map<number, Intl.NumberFormat>()

function getPriceFormatter(digits: number): Intl.NumberFormat {
  let f = priceFormatters.get(digits)
  if (!f) {
    f = new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
    priceFormatters.set(digits, f)
  }
  return f
}

function getAmountFormatter(digits: number): Intl.NumberFormat {
  let f = amountFormatters.get(digits)
  if (!f) {
    f = new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: digits })
    amountFormatters.set(digits, f)
  }
  return f
}

export function formatPrice(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '--'
  return getPriceFormatter(digits).format(value)
}

export function formatAmount(value: number | null | undefined, digits = 4): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '--'
  return getAmountFormatter(digits).format(value)
}

export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '--'
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(2)}%`
}

const compactFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

export function formatCompact(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '--'
  const abs = Math.abs(value)
  if (abs >= 1e9) return `${(value / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `${(value / 1e6).toFixed(2)}M`
  if (abs >= 1e3) return `${(value / 1e3).toFixed(2)}K`
  return compactFormatter.format(value)
}

export function formatTime(ts: number): string {
  // 全站时间戳统一为秒级（后端契约）；防御性兼容毫秒输入
  const ms = ts > 1e12 ? ts : ts * 1000
  const d = new Date(ms)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
