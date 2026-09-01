/**
 * IP 地理定位 → 默认语言。
 *
 * 优先级：
 * 1. 用户手动选择（localStorage 持久化）——最高优先级
 * 2. IP 定位（Cloudflare trace 免费接口，无需 key；失败回退浏览器语言）
 * 3. 默认语言（zh）
 *
 * 国家代码 → 语言映射：中国大陆/港澳台 → zh，其余 → en。
 */
import { useI18n } from 'vue-i18n'

export const LOCALE_STORAGE_KEY = 'app-locale'

/** 支持的语言 */
export type SupportedLocale = 'zh' | 'en'

/** 简体中文区域：中国大陆 + 港澳台 */
const ZH_COUNTRIES = new Set(['CN', 'HK', 'MO', 'TW', 'SG'])

/** 国家代码 → i18n locale */
export function countryToLocale(country: string | null): SupportedLocale {
  if (country && ZH_COUNTRIES.has(country.toUpperCase())) return 'zh'
  return 'en'
}

/** 读取用户手动选择（localStorage） */
export function getSavedLocale(): string | null {
  if (typeof window === 'undefined') return null
  return window.localStorage.getItem(LOCALE_STORAGE_KEY)
}

export function saveLocale(locale: string): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(LOCALE_STORAGE_KEY, locale)
}

export function clearSavedLocale(): void {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
}

/**
 * 通过 Cloudflare trace 接口获取访问者国家代码（免费、免 key、支持 CORS）。
 * 返回 null 表示检测失败（离线 / 接口被墙 / 非浏览器环境）。
 */
export async function detectCountryByIp(): Promise<string | null> {
  if (typeof window === 'undefined') return null
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 1500)
    const res = await fetch('https://www.cloudflare.com/cdn-cgi/trace', {
      signal: controller.signal,
      mode: 'cors',
      // 不缓存，避免黑屏等待
      cache: 'no-store',
    })
    clearTimeout(timer)
    const text = await res.text()
    const match = text.match(/^loc=([A-Za-z]{2})$/m)
    return match?.[1] ?? null
  } catch {
    return null
  }
}

/** 浏览器语言回退（如 zh-CN / en-US） */
export function detectByBrowser(): SupportedLocale {
  if (typeof navigator === 'undefined') return 'en'
  const lang = navigator.language ?? navigator.languages?.[0] ?? ''
  return lang.toLowerCase().startsWith('zh') ? 'zh' : 'en'
}

/** 完整检测流程：手动选择 → IP 定位 → 浏览器回退 */
export async function resolveLocale(): Promise<SupportedLocale> {
  const saved = getSavedLocale()
  if (saved === 'zh' || saved === 'en') return saved
  const country = await detectCountryByIp()
  if (country) return countryToLocale(country)
  return detectByBrowser()
}

/**
 * 应用初始语言：仅当当前语言与检测结果不一致时切换。
 * 用户手动切换语言时也应调用 saveLocale() 持久化，避免下次被 IP 覆盖。
 */
export function useGeoLocale() {
  const i18n = useI18n()
  const switchLocalePath = useSwitchLocalePath()
  const route = useRoute()

  async function applyInitialLocale() {
    // 仅在没有显式语言路径的根路径做一次性 geo 跳转；
    // 带 locale 前缀或深层链接均尊重当前 URL，避免覆盖用户/测试意图。
    // 加 200ms 微延迟让首帧先 paint，避免阻塞黑屏
    if (route.path !== '/') return
    await new Promise<void>((r) => setTimeout(r, 200))
    const target = await resolveLocale()
    if (target === i18n.locale.value) return
    const path = switchLocalePath(target)
    if (path) {
      await navigateTo(path, { replace: true })
    }
  }

  return { applyInitialLocale }
}