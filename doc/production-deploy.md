# 上线前精简 — 生产环境最轻量

> 目标：生产包不含任何 Mock 数据、开关、调试代码。当前 `devMode` 已做运行时分支，生产默认不执行 Mock，但为做到**零体积**，按此档清理后 `npm run generate`。

## 一、 一键切换（必须）

```bash
# .env (生产服务器)
NUXT_PUBLIC_DEV_MODE=false
NUXT_DEV_API_ORIGIN=https://api.yourdomain.com
```

`nuxt.config.ts:23` 读取：`devMode = process.env.NUXT_PUBLIC_DEV_MODE !== 'false'`。

| 值 | 路由 | 接口 |
|---|---|---|
| `true` (默认) | `middleware/auth` 放行，免登录 | `api/http.ts` 拦截 `getMockResponse`，0 真请求 |
| `false` | 正常拦截，未登录跳 `/auth/login` | 直连 `NUXT_DEV_API_ORIGIN` / nginx 代理 |

改后需 **重启并重新构建**：
```bash
rm -rf .nuxt .output
npm run generate   # 产出 .output/public 丢给 nginx
```

## 二、 生产包体积归零（可选，但推荐）

当前 Mock 仍会被 `import { getMockResponse } from './mock'` 打进包（运行时不执行，约 8KB gzip 3KB）。要彻底剔除：

1. **改动态导入**（已预留，1 行）：
```ts
// app/api/http.ts 80 行
if (shouldMock()) {
  const { getMockResponse } = await import('./mock') // 动态，仅 dev 时加载
  const mock = getMockResponse(...)
}
```
Vite 会将 `mock.ts` 拆为独立 chunk，生产 `devMode=false` 时该 chunk 永远不被请求，网络面板 0 字节。

2. **删调试组件**：
```bash
rm app/components/common/DevMockToggle.vue
# app/App.vue 删 <CommonDevMockToggle />
```
该组件仅 `devMode` 有用，生产无需。

3. **删 Mock 源（最轻）**：
```bash
rm -rf app/mocks/securityMock.ts app/stores/mockSecurity.ts app/api/mock.ts
# 若已做 1，删不删都不进包；删了更干净
```

以上 3 步做完，`npm run build -- --analyze` 中 `mock` chunk 消失。

## 三、 上线前检查清单

- [ ] `.env` 已设 `false`，本地 `localStorage` 无 `mock:bypassAuth` 残留（`localStorage.removeItem('mock:bypassAuth')`）
- [ ] `Network` 无 `mock` 字段，`Initiator` 均为真 `/api/` 200
- [ ] `assets / orders / profile` 未登录态跳登录，`kyc / security` 需登录
- [ ] `favicon.svg` / `logo.svg` 为新矢量，非 `logo.png`
- [ ] `npm run lint && npm run test` 通过

## 四、 回滚

开发继续 Mock：`NUXT_PUBLIC_DEV_MODE=true` 重启即回。或临时 `?mockBypass=1` 不改 `.env`。
