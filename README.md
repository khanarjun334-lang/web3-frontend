# Demo Exchange 前端

Nuxt 4（SPA）+ Vue 3 + TypeScript 的加密交易所交易终端 Demo（现货 + 永续合约），全部数据来自 Mock，模拟实时行情推送，无后端依赖。

## 快速开始

```bash
npm install            # 自动执行 postinstall: nuxt prepare
npm run dev            # http://localhost:5173
npm run typecheck      # nuxt typecheck
npm run build          # nuxt build（SSR 关闭，纯 SPA 产物）
npm run preview        # 预览生产构建
npm run lint           # ESLint 检查
npm run format         # Prettier 格式化
npm run test           # Vitest 单元测试
npm run test:e2e       # Playwright 端到端测试（自动构建并预览生产产物）
```

## 功能

- 交易终端：现货 / 永续合约（`/trade/spot/BTCUSDT`、`/trade/futures/BTCUSDT`），共享行情头、K 线、盘口、最近成交
- K 线：lightweight-charts，6 个周期，最后一根 K 线随轮询实时跳动
- 盘口：60 档全量数据、可视窗口动态渲染、合盘/买盘/卖盘、价格精度切换、最新价+标记价
- 合约：开仓/平仓、1x~50x 杠杆、逐仓/全仓、保证金与数量双向联动、持仓面板（ROE/强平价/已实现盈亏）、资金费率结算倒计时
- 委托：当前委托（可撤销）/ 历史委托 / 成交记录（含手续费），现货与合约数据隔离
- 页面：首页 / 行情 / 现货交易 / 合约交易 / 登录 / 注册 / 资产 / 委托单 / 个人中心
- 响应式：三栏 → 两栏 → 单栏，订单簿按容器高度动态计算可见档位

## 目录结构

Nuxt 4 约定：源码在 `app/`（srcDir），页面驱动路由、布局、中间件、组件、composable 均按约定目录自动接入。

```
app/
├─ app.vue                        根组件（NuxtLayout + NuxtPage + ToastHost）
├─ router.options.ts              路由扩展（旧 URL 重定向 + 兜底）
├─ pages/                         路由页面（目录即路由）
│  ├─ index.vue                   首页
│  ├─ markets.vue                 行情列表
│  ├─ trade/spot/[symbol].vue     现货终端页（薄包装 TradingTerminal）
│  ├─ trade/futures/[symbol].vue  合约终端页（薄包装 TradingTerminal）
│  ├─ auth/login.vue / register.vue
│  ├─ assets.vue / orders.vue / profile.vue
├─ layouts/
│  ├─ default.vue                 通用布局（Header + 内容 + Footer）
│  ├─ trading.vue                 交易布局（Header + 全屏内容）
│  └─ auth.vue                    认证布局（居中卡片，无 Header）
├─ components/
│  ├─ common/                     AppHeader / AppFooter / AppEmpty / AppLoading / AppError / ToastHost
│  ├─ market/                     行情通用组件（预留目录）
│  ├─ trading/                    交易共享组件（TradingTerminal / MarketHeader / KlineChart / OrderBook / OrderForm / OrderHistory / RecentTrades）
│  ├─ futures/                    合约专用（OrderForm / PositionPanel）
│  └─ account/                    账户组件（预留目录）
├─ composables/                   组合式逻辑（可跨组件复用）
│  ├─ marketStream.ts             行情轮询数据流（现货/合约共用，useMarket 的底层实现）
│  ├─ useMarket.ts                按 deps 创建市场数据流
│  ├─ useTrading.ts               按市场分发到现货/合约 store 的交易操作
│  ├─ useOrderBook.ts             订单簿视图状态与切片逻辑（OrderBook 使用）
│  ├─ usePrecision.ts             价格精度推断（MarketHeader/OrderForm/RecentTrades 使用）
│  ├─ useAuth.ts                  登录/注册/当前用户/登出
│  └─ useWebSocket.ts             WS 客户端骨架包装（见 api/ws.ts）
├─ middleware/
│  └─ auth.ts                     路由守卫骨架（预留，当前未强制启用）
├─ stores/                        Pinia 单例（薄壳，逻辑在 composables）
│  ├─ trading.ts / futures.ts     交易数据 + 下单/撤单
│  ├─ auth.ts                     认证状态
│  ├─ market.ts                   当前交易对与市场列表
│  └─ account.ts                  账户余额
├─ api/                           REST/WS 门面（接真实后端时只改这里）
│  ├─ trading.ts / futures.ts / auth.ts / account.ts
│  └─ ws.ts                       WebSocket 架构层骨架
├─ mock/                          市场引擎 + 各数据源（kline/orderbook/trades/orders/positions/account/funding/auth）
├─ types/                         按域拆分（market / order / position / trading / account，index.ts 兜底出口）
├─ utils/                         constants / precision / format
└─ assets/styles/global.css       深色主题变量与全局样式
```

`~/` 与 `@/` 均指向 `app/`。Nuxt 组件自动导入按目录加前缀（如 `common/AppHeader.vue` → `CommonAppHeader`）；交易/合约组件在组件内部显式导入，避免同名冲突。

## 架构决策记录

- **Nuxt 4（SSR 关闭）**：`ssr: false`，纯 SPA 产物（Nitro 提供静态托管入口）。交易类页面无 SEO 需求，SPA 保持原有纯前端行为，路由由 Nuxt 接管。
- **部署走 `nuxt generate` + nginx 静态托管**：`Dockerfile` 构建阶段执行 `npm run generate`，产物 `.output/public` 由 nginx 托管；SPA 回退与 `_nuxt/` 强缓存策略见 `nginx.conf`。交易对路由参数经 `definePageMeta.validate` 校验，非法 symbol 返回 404 兜底回首页。
- **路由扩展用 `router.options.ts` 的 `routes` 函数**：Nuxt 4 已移除 Nuxt 2/3 的 `extendRoutes`，官方推荐在 `app/router.options.ts` 导出 `routes` 函数扩展路由（本工程用于旧 URL `/trade`、`/futures` 重定向与兜底）。
- **Element Plus 本期不引入**：暂无表单密集型页面，避免未使用依赖。已在 `components/` 预留扩展位。
- **Tailwind 本期不引入**：其 preflight 会冲击现有深色 UI。保持 CSS 变量方案。
- **Vitest + Playwright 已引入**：单测覆盖 utils、composables 与核心交易 store（合约加仓合并/平仓记账/Toast 队列），e2e 覆盖主要路由与关键交互（跑在生产构建的预览上）。`vitest.config.ts` 单独维护 `@`/`~` 别名指向 `app/`，不依赖 Nuxt 构建。
- **pnpm 评估**：当前保持 npm（锁文件与 CI 一致，工作正常）。`pnpm import` 在 pnpm 11.7.0 上报内部错误（`ERR_PNPM_RESOLUTION_POLICY_VIOLATIONS_UNHANDLED`），迁移前需先确认该问题在目标版本已修复，并全量重装验证依赖在 strict node_modules 下的兼容性。
- **注意**：Nuxt 生成的 `tsconfig.json` 默认开启 `noUncheckedIndexedAccess`，索引访问返回 `T | undefined`，编码时需显式判空。

## 接入真实后端

仅需替换 `app/api/*.ts` 的实现（保持函数签名不变）：REST 走 `api/trading.ts` / `api/futures.ts` / `api/auth.ts` / `api/account.ts`，推送走 `api/ws.ts`（`createWsClient` 骨架已留好 subscribe/unsubscribe 入口，可经 `composables/useWebSocket` 桥接进 `marketStream`）。组件与 Store 无需改动。