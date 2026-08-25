# Demo Exchange 前端 — Release Readiness

**Version:** 0.1.0  
**Status:** Ready for deployment  
**Last verified:** 2026-08-25

---

## 1. Release Overview

本项目是 Nuxt 4（SPA）+ Vue 3 + TypeScript 的加密货币交易终端 Demo，覆盖现货与永续合约行情、交易、资产管理、委托单、个人中心等核心模块。

当前版本为 **Mock 数据驱动**，无需真实后端即可独立运行；接入真实后端时只需替换 `app/api/*.ts` 的实现并保持函数签名不变。

---

## 2. Deployment Options

### 2.1 Docker（推荐）

```bash
docker build -t demo-exchange-web .
docker run -d -p 8080:80 demo-exchange-web
```

- 默认通过 socat + 宿主代理转发到调试后端，可通过 `-e BACKEND_HOST=xxx` 覆盖。
- 容器内 nginx 对 `/api/`、`/ws/` 做同源反代，浏览器端无跨域问题。
- 详见 `README.md` 与 `Dockerfile`。

### 2.2 静态托管

```bash
npm run generate
# 部署 .output/public 到任意静态托管（nginx / Vercel / Netlify / S3 + CloudFront 等）
```

- `ssr: false`，产物为纯静态 SPA。
- 需确保托管方将所有路由回退到 `index.html`。
- `/api/` 与 `/ws/` 需额外配置同源反代或 CORS。

### 2.3 Node Server

```bash
npm run build
node .output/server/index.mjs
```

- Nitro preset `node-server`，适合以容器或进程方式运行。

---

## 3. Pre-release Verification

所有门禁已在干净环境下执行并通过：

```bash
npm install
npm run typecheck      # ✅ pass
npm run lint           # ✅ pass
npm run test:unit      # ✅ 44 passed
npm run test:e2e       # ✅ 19 passed
npm run build          # ✅ 2.39 MB (585 kB gzip)
npm run generate       # ✅ prerendered 11 routes
```

### Security

```bash
npm audit
```

- **0 vulnerabilities**（截至 2026-08-25）

### Bundle

- 客户端总大小：约 **2.39 MB**，gzip 后 **585 kB**
- 最大 JS chunk：`DWpW8jFp.js`（lightweight-charts + 交易终端逻辑），gzip 64.6 kB
- 已移除未使用的 `motion-v` 依赖，减少潜在 bundle 风险

---

## 4. Scope & Limitations

- **数据状态**：当前全部行情、账户、委托、用户数据均为前端 Mock，撮合与资产变动为模拟行为。
- **后端接入**：真实后端需替换 `app/api/trading.ts`、`app/api/futures.ts`、`app/api/auth.ts`、`app/api/account.ts`、`app/api/ws.ts`，保持现有函数签名不变。
- **认证中间件**：`middleware/auth.ts` 为预留骨架，当前未强制启用；生产环境建议根据后端会话状态启用。
- **WebSocket**：`app/api/ws.ts` 已提供 `createWsClient` 骨架，可桥接到真实推送服务。
- **i18n**：支持 `zh`（默认）与 `en`，URL 前缀 `/en/*` 不会被 geo 自动逻辑覆盖。

---

## 5. Environment Variables

复制 `.env.example` 为 `.env` 后生效：

| Variable | Description | Default |
|---|---|---|
| `NUXT_DEV_API_ORIGIN` | 开发环境调试后端地址 | `http://yeex.bebeto.top` |

生产环境变量通过 `Dockerfile` / `nginx.conf` 的 `BACKEND_HOST` 注入。

---

## 6. Sign-off Checklist

- [x] 生产构建通过 (`npm run build`)
- [x] 静态生成通过 (`npm run generate`)
- [x] TypeScript 类型检查通过
- [x] ESLint 通过
- [x] 单元测试通过
- [x] E2E 测试通过
- [x] `npm audit` 无高危漏洞
- [x] 未使用依赖已移除 (`motion-v`)
- [x] README / Dockerfile / nginx.conf 与当前代码一致
- [x] `.env` / `.output` / `node_modules` 已纳入 `.gitignore`

---

## 7. Contacts & Next Steps

- 后端接入与代理排错见 `doc/frontend-dev-proxy.md`
- 接口契约与错误码见 `doc/frontend-api.md`
- 后续迭代建议：接入真实后端后补充合约强平、资金费率、订单簿增量推送等端到端测试。
