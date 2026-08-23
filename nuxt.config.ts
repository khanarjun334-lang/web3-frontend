export default defineNuxtConfig({
  /** 交易页为纯前端交互终端，关闭 SSR，保持 SPA 模式 */
  ssr: false,

  devServer: {
    port: 5173,
  },

  css: ['~/assets/styles/global.css'],

  modules: ['@pinia/nuxt', '@nuxtjs/i18n'],

  app: {
    head: {
      htmlAttrs: { lang: 'zh' },
      title: 'Demo Exchange · 交易终端',
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    },
  },

  i18n: {
    locales: [
      { code: 'zh', name: '中文', language: 'zh-CN', file: 'zh.json' },
      { code: 'en', name: 'English', language: 'en-US', file: 'en.json' },
    ],
    defaultLocale: 'zh',
    strategy: 'prefix_except_default',
    detectBrowserLanguage: false,
    langDir: 'locales',
    compilation: { strictMessage: false },
  },

  compatibilityDate: '2026-08-20',
})