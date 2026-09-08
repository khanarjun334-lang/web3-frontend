export default defineNuxtConfig({
  /** 交易页为纯前端交互终端，关闭 SSR，保持 SPA 模式 */
  ssr: false,

  devServer: {
    port: 5173,
  },

  runtimeConfig: {
    public: {
      /**
       * Mock/免登录开发模式总开关。安全默认值是 false：
       * 未显式声明 NUXT_PUBLIC_DEV_MODE 的构建（生产镜像/无 .env 的机器）一律走真后端；
       * 本地开发由 .env（NUXT_PUBLIC_DEV_MODE=true）显式开启，仍可用
       * ?mockBypass=1 或 localStorage mock:bypassAuth 临时切换双数据源。
       * 注意：静态 SPA 下此值为构建时烘焙，Docker 运行时 ENV 改不动已产物，需 build-arg 传入。
       */
      devMode: process.env.NUXT_PUBLIC_DEV_MODE === 'true',
      /** API 超时（ms），构建时由 NUXT_PUBLIC_API_TIMEOUT_MS 注入，默认 15000，运行时钳制 5s~60s */
      apiTimeoutMs: Number(process.env.NUXT_PUBLIC_API_TIMEOUT_MS ?? 15000),
    },
  },

  vite: {
    server: {
      /**
       * dev 响应显式 no-store：阻止 Chrome 磁盘缓存 dev 模块。
       * Windows 上反复 304 复验同一批 /_nuxt 模块会导致
       * ERR_CACHE_READ_FAILURE（缓存条目损坏后无法读回），
       * 进而动态入口 entry/pages 拉取失败。dev 是本机请求，无带宽代价。
       */
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  },

  css: [
    '@fontsource-variable/inter',
    '@fontsource-variable/space-grotesk',
    '@fontsource-variable/jetbrains-mono',
    '@fontsource/montserrat/500.css',
    '@fontsource/montserrat/600.css',
    '@fontsource/montserrat/700.css',
    '@fontsource/montserrat/800.css',
    '@fontsource/montserrat/700-italic.css',
    '~/assets/styles/global.css',
  ],

  modules: ['@pinia/nuxt', '@nuxtjs/i18n'],

  /**
   * 关闭组件定位锚点（Component Inspector）：
   * dev 模式下它会在每个组件位置注入 <button>file:line:col</button> 锚点，
   * 高密度列表（盘口行）中会以裸按钮形式混入渲染，干扰交易界面。
   */
  devtools: {
    enabled: false,
  },

  /**
   * 开发环境把 /api 与 /ws 反代到调试后端（doc/frontend-dev-proxy.md）：
   * - 网关按 Host 头白名单路由，changeOrigin 必须为 true，否则全部 404；
   * - /ws 必须开启 ws，否则 WebSocket 升级失败；
   * - 后端地址从环境变量 NUXT_DEV_API_ORIGIN 读取（等价于文档的 API_TARGET），
   *   默认指向文档给出的调试环境，生产构建不受影响。
   */
  nitro: {
    devProxy: {
      '/api/': {
        target: `${process.env.NUXT_DEV_API_ORIGIN ?? 'http://yeex.bebeto.top'}/api/`,
        changeOrigin: true,
      },
      '/ws/': {
        target: `${process.env.NUXT_DEV_API_ORIGIN ?? 'http://yeex.bebeto.top'}/ws/`,
        ws: true,
        changeOrigin: true,
      },
    },
  },

  app: {
    head: {
      htmlAttrs: { lang: 'zh' },
      title: 'Demo Exchange · 交易终端',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    },
    /** 默认页面使用淡入上滑过渡；交易终端数据密集，在页面级关闭 */
    pageTransition: { name: 'page', mode: 'out-in' },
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