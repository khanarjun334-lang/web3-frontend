import type { RouterConfig } from '@nuxt/schema'
import { DEFAULT_SYMBOL } from '~/utils/constants'

/**
 * 扩展 Vue Router：旧 URL 重定向 + 兜底路由。
 * 文件路由（pages/）由 Nuxt 自动生成，此处仅追加兼容路由。
 */
export default <RouterConfig>{
  routes(_routes) {
    return [
      ..._routes,
      { path: '/trade', redirect: `/trade/spot/${DEFAULT_SYMBOL}` },
      { path: '/futures', redirect: `/trade/futures/${DEFAULT_SYMBOL}` },
      { path: '/:pathMatch(.*)*', redirect: '/' },
    ]
  },
}