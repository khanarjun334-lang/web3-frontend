# Demo Exchange 前端

Nuxt 4（SPA）+ Vue 3 + TypeScript 的加密交易所交易终端 Demo（现货），数据来自真实调试后端（`doc/frontend-api.md`），开发环境经 Nitro devProxy 反代联调。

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

## 本地联调后端

前端所有请求走相对路径 `/api/...`、`/ws/...`，开发环境由 Nitro devProxy 反代到调试后端，生产环境由 nginx 同路径反代，代码无需区分环境。

```bash
copy .env.example .env   # 配置 NUXT_DEV_API_ORIGIN（默认即文档给出的调试后端）
npm run dev
```

- 代理约定、自检 6 步、排查对照表见 `doc/frontend-dev-proxy.md`；接口清单与错误码见 `doc/frontend-api.md`
- 关键配置：`changeOrigin: true`（网关按 Host 白名单路由）、`/ws` 开启 `ws: true`
- 测试账号信息由后端在 `doc/frontend-dev-proxy.md` 文末维护，**不要写入代码或提交到其他文件**

## Docker 部署

镜像内 nginx 对 `/api/` 与 `/ws/` 做同源反代（等价于本地 devProxy 的生产形态），因此**无需本地运行 dev server，Docker 部署即可访问调试后端**：

```bash
docker build -t demo-exchange-web .
docker run -d -p 8080:80 demo-exchange-web
# 浏览器访问 http://<docker主机IP>:8080（同源代理，无跨域问题）
```

- 后端主机名默认取 `doc/frontend-dev-proxy.md` 给出的调试后端；更换目标：`docker run -e BACKEND_HOST=api.example.com -d -p 8080:80 demo-exchange-web`
- 网关按 Host 白名单路由，nginx 已将 Host 头改写为 `BACKEND_HOST`（等价于 changeOrigin: true）；`/ws/` 带 Upgrade 头支持 WebSocket 升级
- 前提：运行容器的机器需要能访问到目标后端

## 功能

- 交易终端：现货（`/trade/spot/BTCUSDT`），行情头、K 线、盘口、最近成交全部来自真实后端
- K 线：lightweight-charts，6 个周期，最后一根 K 线随轮询实时跳动
- 盘口：后端全量深度、可视窗口动态渲染、合盘/买盘/卖盘、价格精度切换、最新价
- 现货交易：限价/市价下单、当前委托（可撤销）/ 历史委托 / 成交记录，错误码引导（未激活/等级不足等）
- 账户：登录 / 注册（含 OTP 分支）/ 资产余额（真实后端）
- 页面：首页 / 行情 / 现货交易 / 登录 / 注册 / 资产 / 委托单 / 个人中心
- 响应式：三栏 → 两栏 → 单栏，订单簿按容器高度动态计算可见档位
- 合约（永续）：后端暂无对应接口，入口已下线；旧路由 `/futures` 重定向回首页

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
│  ├─ common/                     AppHeader / AppFooter / AppEmpty / AppError / ToastHost
│  ├─ market/                     行情通用组件（预留目录）
│  ├─ trading/                    交易共享组件（TradingTerminal / MarketHeader / KlineChart / OrderBook / OrderForm / OrderHistory / RecentTrades）
│  ├─ account/                    账户组件（预留目录）
├─ composables/                   组合式逻辑（可跨组件复用）
│  ├─ marketStream.ts             行情轮询数据流（useMarket 的底层实现）
│  ├─ useMarket.ts                按 deps 创建市场数据流
│  ├─ useOrderBook.ts             订单簿视图状态与切片逻辑（OrderBook 使用）
│  ├─ usePrecision.ts             价格精度推断（MarketHeader/OrderForm/RecentTrades 使用）
│  └─ useAuth.ts                  登录/注册/当前用户/登出
├─ middleware/
│  └─ auth.ts                     路由守卫骨架（预留，当前未强制启用）
├─ stores/                        Pinia 单例（薄壳，逻辑在 composables）
│  ├─ trading.ts                  交易数据 + 下单/撤单
│  ├─ auth.ts                     认证状态
│  ├─ market.ts                   当前交易对与市场列表
│  └─ account.ts                  账户余额
├─ api/                           REST/WS 门面（接真实后端时只改这里）
│  ├─ trading.ts / auth.ts / account.ts / wallet.ts / profile.ts
│  └─ ws.ts                       WebSocket 架构层骨架
├─ types/                         按域拆分（market / order / trading / account，index.ts 兜底出口）
├─ utils/                         constants / precision / format
└─ assets/styles/global.css       深色主题变量与全局样式
```

`~/` 与 `@/` 均指向 `app/`。Nuxt 组件自动导入按目录加前缀（如 `common/AppHeader.vue` → `CommonAppHeader`）；交易/合约组件在组件内部显式导入，避免同名冲突。

## 架构决策记录

- **Nuxt 4（SSR 关闭）**：`ssr: false`，纯 SPA 产物（Nitro 提供静态托管入口）。交易类页面无 SEO 需求，SPA 保持原有纯前端行为，路由由 Nuxt 接管。
- **部署走 `nuxt generate` + nginx 静态托管**：`Dockerfile` 构建阶段执行 `npm run generate`，产物 `.output/public` 由 nginx 托管；SPA 回退与 `_nuxt/` 强缓存策略见 `nginx.conf`。交易对路由参数经 `definePageMeta.validate` 校验，非法 symbol 返回 404 兜底回首页。容器内 nginx 同时对 `/api/`、`/ws/` 做同源反代（Host 改写 + WS Upgrade），后端地址经 `BACKEND_HOST` 环境变量注入，模板经 nginx 官方镜像的 envsubst 机制渲染。
- **路由扩展用 `router.options.ts` 的 `routes` 函数**：Nuxt 4 已移除 Nuxt 2/3 的 `extendRoutes`，官方推荐在 `app/router.options.ts` 导出 `routes` 函数扩展路由（本工程用于旧 URL `/trade`、`/futures` 重定向与兜底）。
- **Element Plus 本期不引入**：暂无表单密集型页面，避免未使用依赖。已在 `components/` 预留扩展位。
- **Tailwind 本期不引入**：其 preflight 会冲击现有深色 UI。保持 CSS 变量方案。
- **Vitest + Playwright 已引入**：单测覆盖 utils、api 适配器与 composables，e2e 覆盖主要路由与关键交互（跑在生产构建的预览上）。`vitest.config.ts` 单独维护 `@`/`~` 别名指向 `app/`，不依赖 Nuxt 构建。
- **pnpm 评估**：当前保持 npm（锁文件与 CI 一致，工作正常）。`pnpm import` 在 pnpm 11.7.0 上报内部错误（`ERR_PNPM_RESOLUTION_POLICY_VIOLATIONS_UNHANDLED`），迁移前需先确认该问题在目标版本已修复，并全量重装验证依赖在 strict node_modules 下的兼容性。
- **注意**：Nuxt 生成的 `tsconfig.json` 默认开启 `noUncheckedIndexedAccess`，索引访问返回 `T | undefined`，编码时需显式判空。

## 真实后端联调（已完成）

现货与公开行情已接入真实调试后端（见 `doc/frontend-dev-proxy.md` 与 `doc/frontend-api.md`）：

- REST：`api/trading.ts` / `api/auth.ts` / `api/account.ts` / `api/wallet.ts` / `api/profile.ts`，全部走相对路径 `/api/...`，会话凭据为 Cookie
- 后端返回结构差异在 `api/adapters.ts` 统一适配（单市场 ticker 为键值对映射、盘口为订单对象数组等）
- 关键错误码（未激活 `jwt.decode_and_verify`、等级不足 `market.trade.not_permitted`、OTP 等）在 `api/http.ts` 收敛并映射为引导型文案
- 行情实时性：成交走 WS `{market}.trades` 逐笔推送（毫秒级）、行情走 `global.tickers` 推送 + 1s 轮询兜底、盘口 1s 轮询（`composables/marketStream.ts`）；WS 客户端见 `api/ws.ts`
- dev 环境由 `modules/dev-ws-proxy.ts` 在 dev server 上反代 `/ws/*` 并改写 Origin（网关按 Origin 白名单校验 WS，Nitro devProxy 不支持升级）；生产由 nginx 同源反代
- 关键错误码（未激活 `jwt.decode_and_verify`、等级不足 `market.trade.not_permitted`、OTP 等）在 `api/http.ts` 收敛并映射为引导型文案
- 合约（永续）后端暂无接口，页面保留并显示「功能未实现」占位；待后端提供端点后按 `api/*` 门面签名接入即可