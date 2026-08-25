# 前端本地联调接入方式

本文只讲一件事：前端如何从本地开发环境连上调试用的后端。
接口清单和调用约定在 `docs/frontend-api.md`，两份配合使用。

调试后端部署在 `http://yeex.bebeto.top`，当前是 **HTTP，未启用 HTTPS**。

## 结论

**必须让本地 dev server 把 `/api` 和 `/ws` 反向代理到后端，不能跨域直连。**

走代理时浏览器看到的是同源请求，既不触发 CORS，也没有 Cookie 的 SameSite
限制，完整登录流程可用；服务器零改动。跨域直连在浏览器层面必然失败，原因见
文末「为什么不能跨域直连」。

本文的配置已在本地完整实测通过，结果见「实测结论」。

## 配置

后端地址从环境变量读取（下文用 `API_TARGET`），不要硬编码进前端仓库。

### Vite

```js
// vite.config.js
export default {
  server: {
    proxy: {
      '/api': { target: process.env.API_TARGET, changeOrigin: true },
      '/ws':  { target: process.env.API_TARGET, changeOrigin: true, ws: true },
    },
  },
}
```

### webpack-dev-server 5 / 6

**`proxy` 必须是数组**，对象写法在 v5 起会直接 schema 校验失败。
作用域用 `context`（也接受 `path` / `pathFilter`）：

```js
// webpack.config.js
devServer: {
  proxy: [
    { context: ['/api'], target: process.env.API_TARGET, changeOrigin: true },
    { context: ['/ws'],  target: process.env.API_TARGET, changeOrigin: true, ws: true },
  ],
}
```

### webpack-dev-server 4 及更早

v4 仍接受对象写法：

```js
devServer: {
  proxy: {
    '/api': { target: process.env.API_TARGET, changeOrigin: true },
    '/ws':  { target: process.env.API_TARGET, changeOrigin: true, ws: true },
  },
}
```

### CRA 的 setupProxy.js

CRA 不走 `devServer.proxy`，直接挂中间件：

```js
// src/setupProxy.js
const { createProxyMiddleware } = require('http-proxy-middleware')

module.exports = (app) => {
  app.use(createProxyMiddleware('/api', {
    target: process.env.API_TARGET, changeOrigin: true,
  }))
  app.use(createProxyMiddleware('/ws', {
    target: process.env.API_TARGET, changeOrigin: true, ws: true,
  }))
}
```

### Next.js

用 `next.config.js` 的 `rewrites()`，写法不同、原理一致。

## 三点必须注意

1. **`/ws` 必须加 `ws: true`**，否则 `/ws/market/*` 的 WebSocket 升级会失败。

2. **`changeOrigin: true` 必须写，不是可选项。** 网关按 `Host` 头路由，
   只放行固定白名单。不写这一项时 `Host` 会保留你 dev server 的值，
   于是出现一种**依赖你访问地址的诡异现象**：

   | 你打开的地址 | 不写 `changeOrigin` 的结果 |
   | --- | --- |
   | `http://localhost:3000` | 恰好能通（`localhost` 在白名单内，匹配时忽略端口） |
   | `http://127.0.0.1:3000` | 全部 `404`（`127.0.0.1` 不在白名单内） |

   两个地址指向同一个 dev server，行为却不同。写上 `changeOrigin: true`
   后 `Host` 变成后端主机名，两种访问方式都稳定可用。

3. 业务代码里一律使用**相对路径**（`/api/auth/...`、`/api/exchange/...`），
   与 `docs/frontend-api.md`「基础地址」一节的要求一致。这样从代理切到
   同域部署时无需改动。

不需要配 `cookieDomainRewrite`。后端下发的会话 Cookie 不带 `Domain=`，
属于 host-only，浏览器会自动归到代理的 host 上（已实测确认）。

## 接入自检

代理配好后按这个顺序验证，哪一步断了就能定位到哪一层。
这 6 步已在本地实测全部通过。

| 步骤 | 请求 | 期望 | 失败说明 |
| --- | --- | --- | --- |
| 1 | `GET /api/exchange/public/markets` | `200`，市场数组 | 代理完全没生效 |
| 2 | `GET /api/auth/identity/configs` | `200` | 只代理了 `/api/exchange`，漏了 `/api/auth` |
| 3 | `POST /api/auth/identity/sessions` | `200` | `401` 见「登录流程（含两步验证）」 |
| 4 | `GET /api/auth/resource/users/me` | `200` | `401` 说明代理没转发 Cookie |
| 5 | `GET /api/exchange/account/balances` | `200` | `401 jwt.decode_and_verify` 是账号未激活，见「注册后的两道门槛」 |
| 6 | 连 `/ws/market/public?stream=global.tickers` | `101` | 通常是漏了 `ws: true` |

第 3、5 步指向的两节都在 `docs/frontend-api.md` 里。

## 排查对照表

| 现象 | 原因 |
| --- | --- |
| 所有 `/api/*` 返回 `404`，dev server 日志无报错 | `Host` 不在网关白名单内。`404` 来自网关不是代理，最容易误判，先查 `changeOrigin` |
| 公开接口正常、认证接口全部失败 | 大概率没走代理（跨域直连）。先查代理，不要怀疑凭据 |
| WebSocket 连不上，HTTP 接口正常 | `/ws` 那条漏了 `ws: true` |
| `401 jwt.decode_and_verify` | 账号未激活，不是会话失效。若统一登出会陷入循环 |
| webpack 启动即报 `proxy` 配置校验错误 | v5/v6 的 `proxy` 要用数组写法 |

## 为什么不能跨域直连

服务器当前三项配置叠加后，跨域携带凭据在浏览器层面被硬性阻断，
不是调参能解决的问题，不要在这个方向上花时间：

| 配置 | 现状 |
| --- | --- |
| 传输协议 | HTTP，未启用 HTTPS |
| 网关 CORS 白名单 | 只含 `http://yeex.bebeto.top` 一个 origin，精确匹配 |
| `Access-Control-Allow-Credentials` | 未配置 |

认证使用会话 Cookie。从 `http://localhost:3000` 请求该服务器属于跨站，
浏览器要求 Cookie 带 `SameSite=None`，而 `SameSite=None` 必须配 `Secure`，
`Secure` Cookie 只能由 HTTPS 响应设置。服务器是 HTTP，因此这条链必然断开。

实际表现是：**公开行情接口能拿到数据，登录之后的所有接口都拿不到。**

## 参考实现

服务器上还跑着一份 Openware baseapp（`http://yeex.bebeto.top/`），
连的是同一套后端。遇到「某个接口的请求体到底长什么样」「登录后凭据怎么传」
这类问题时，用浏览器开发者工具看它的真实请求最快。

这份 baseapp 会在新前端可用后关闭，届时该地址会返回 `404`。

## 实测结论

在本地栈上用真实 Vite dev server（v8.2.2）跑通了全链路，
代理配置与上文「Vite」一节一致。

| 验证项 | 结果 |
| --- | --- |
| 自检 6 步 | 全部通过（`200 / 200 / 200 / 200 / 200 / 101`） |
| 登录账号 | `member`，`level 3`，`active` |
| 会话 Cookie | `_barong_session`，`HttpOnly`，无 `Domain=`、无 `Secure` |
| Cookie 落点 | 代理自身的 host，无需 `cookieDomainRewrite` |
| 跨服务认证 | 带 Cookie 请求 `/api/exchange/account/balances` 返回 `200`，Cookie→JWT 换发正常 |
| 公开行情 WS | `101`，并收到 `{"success":{"message":"subscribed"}}` 确认帧 |
| 私有行情 WS | 带 Cookie 连 `/ws/market/private` 返回 `101` |
| 反面场景 | `Host` 不在白名单时全部 `404`，且 dev server 无报错 |

两点与服务器环境的差异，供复核时参考：

- 测试打的是本地栈（`www.localhost`）而非服务器。两者由同一套模板渲染，
  网关的 `Host` 白名单规则相同。
- 本地 `www.localhost` 不参与 DNS 解析，所以测试用
  `target: http://127.0.0.1` 加显式 `Host` 头，等价模拟服务器上
  `changeOrigin: true` 的效果。注意 `changeOrigin` 会覆盖手写的
  `headers.Host`，两者不要同时配。

webpack 的数组写法未做运行时实测，是依据 webpack-dev-server v6.0.0 的
`options.json` schema（`proxy` 声明为 `array`）和 `lib/Server.js` 中
`context / path / pathFilter` 的取值逻辑确认的；`changeOrigin`、`ws`
两个键在其底层 `http-proxy-middleware` v4 → `httpxy` 的选项定义中均存在。

```
用这种方式访问，公开数据是能直接请求到的；
还有部分内容要带用户名和密码，我得会给你创建一个
登录邮箱 (Email)：[frontend_test@example.com](mailto:frontend_test@example.com) 
登录密码 (Password)：Password123! 
用户 UID：IDCB3B8275A3 
用户状态 (State)：active 
会员等级 (Level)：3（最高等级，充值、提现、买卖下单权限全部已解锁） 
usdt,10000.0   eth,10000.0   btc,10000.0   sol,10000.0   bnb,10000.0   doge,10000.0 
注意后面调用的时候不要随便开启OTP验证哈，开始阶段的话应该还用不到，要不然后面登录的时候会多一次验证，更麻烦
```

