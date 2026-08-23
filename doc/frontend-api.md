# 前端接口调用说明

本文档是前端客户端的公开接口调用约定。
新代码必须使用本文档中的公共路径。

## 基础地址

使用当前页面的 origin(43.154.71.248)，不要硬编码后端服务域名。

```text
HTTP:  <page-origin>/api/...
WS:    ws(s)://<page-origin>/ws/market/...
```

生成的运行时配置提供以下基础路径：

| 客户端模块 | 基础路径 | 可用性 |
| --- | --- | --- |
| 认证 | `/api/auth` | 可用 |
| 交易 | `/api/exchange` | 可用 |
| 流动性 | `/api/liquidity` | 暂不可用 |
| 业务扩展 | `/api/business` | 暂不可用 |
| 业务引擎扩展 | `/api/engine` | 暂不可用 |
| 行情流 | `/ws/market` | 可用 |

标记为「暂不可用」的模块，路径契约已经固定，但后端服务在当前部署中没有运行，
详见文末「当前不可用的接口」。

本文档同时包含调用规范和完整接口清单，是发给前端同事的唯一接口文档。

## 接口清单

以下接口均使用公共网关路径。

## 认证

公开认证接口：

```http
GET  /api/auth/identity/configs
POST /api/auth/identity/sessions
POST /api/auth/identity/users
```

需要认证的 HTTP 请求使用会话 Cookie 或认证流程签发的访问令牌。
浏览器客户端应保持既有凭据行为，不得将敏感信息放入查询参数。

### 登录流程（含两步验证）

登录可能需要两次请求，前端必须实现 OTP 分支，否则开启了两步验证的账号无法登录。

第一步，提交邮箱和密码：

```http
POST /api/auth/identity/sessions
{ "email": "...", "password": "..." }
```

- `200`：登录成功，响应体是当前用户信息，会话 Cookie 已下发。
- `401` + `identity.session.missing_otp`：**凭据正确**，但该账号开启了两步验证，
  需要引导用户输入 6 位验证码。不要把这个 `401` 当作密码错误提示。
- `401` + 其他错误码：凭据无效。

第二步，带上验证码重新提交同一接口：

```http
POST /api/auth/identity/sessions
{ "email": "...", "password": "...", "otp_code": "123456" }
```

- `200`：登录成功。
- `403` + `identity.session.invalid_otp`：验证码错误或已过期，提示重新输入。

退出登录使用 `DELETE /api/auth/identity/sessions`。

### 注册后的两道门槛

登录成功（`200`）**不等于**所有接口都能调用。新注册用户会依次遇到两道门槛，
两者的返回码容易被误判为登录失效，前端必须分别处理。

**门槛一：账号未激活。** 刚注册的账号可以正常登录，也能读取
`/api/auth/resource/*`（返回 `200`），但**所有** `/api/exchange/*` 接口都返回：

```json
{ "errors": ["jwt.decode_and_verify"] }
```

状态码是 `401`，看起来像令牌失效，实际原因是账号尚未激活。
**前端不能在这里触发重新登录或反复刷新会话**，应引导用户完成邮箱验证。
账号激活后同一批接口立即返回 `200`，无需重新登录。

**门槛二：账户等级不足。** 激活后账户查询类接口即可使用，
但交易接口仍会返回 `403`：

```json
{ "errors": ["market.trade.not_permitted"] }
```

需要用户提升认证等级后才能下单。前端应把这个 `403` 渲染成引导完成认证的提示，
而不是「无权限」或「系统错误」。

常见的认证接口示例：

```http
GET  /api/auth/resource/users/me
GET  /api/exchange/account/balances
GET  /api/exchange/market/orders?market=ethusdt
```

## 请求约定

- JSON 请求体使用 `Content-Type: application/json`。
- URL 查询参数用于筛选、分页和交易市场选择。
- 币种和交易市场标识使用小写，例如 `usdt` 和 `ethusdt`。
- `time_from`、`time_to` 等时间筛选参数使用秒级 Unix 时间戳。
- 分页使用 `page` 和 `limit`；接口可能通过 `total`、`page` 和
  `per-page` 响应头返回分页信息。
- 不得在 URL 中传递 API key、签名、密码或 OTP。

Example withdrawal query:

```text
GET /api/exchange/account/withdraws?currency=usdt&page=1&limit=20
```

创建提现需要在 JSON 请求体中提供 `beneficiary_id`、`currency` 和 `amount`。
敏感操作可能还需要提供 `otp`。收款地址必须属于当前用户且处于启用状态。

## 响应与错误

成功响应使用具体资源对应的 JSON 对象或数组。客户端应以不区分大小写的方式处理响应头。

| 状态码 | 含义 |
| --- | --- |
| `200` | 读取或更新成功 |
| `201` | 创建成功 |
| `204` | 删除成功且无响应体 |
| `400` | 请求格式错误 |
| `401` | 未认证或认证信息无效 |
| `403` | 已认证但无权限 |
| `404` | 资源或路径不存在 |
| `422` | 参数校验或业务规则失败 |
| `429` | 超过限流阈值 |
| `5xx` | 服务端或上游临时故障 |

参数校验和业务失败通常包含 `errors` 数组：

```json
{
  "errors": ["account.withdraw.invalid_amount"]
}
```

前端应根据错误码显示面向用户的翻译，不得向用户暴露内部服务名称。

## 公开行情数据

```http
GET /api/exchange/public/markets
GET /api/exchange/public/markets/tickers
GET /api/exchange/public/markets/ethusdt/tickers
GET /api/exchange/public/markets/ethusdt/order-book
GET /api/exchange/public/markets/ethusdt/trades
GET /api/exchange/public/markets/ethusdt/k-line?period=1
```

行情数据为公开数据，可根据响应头进行缓存。
市场列表和 ticker 字段都是动态数据，不要硬编码当前启用的市场集合。

## WebSocket

公开行情流：

```text
GET /ws/market/public?stream=global.tickers
```

私有行情流：

```text
GET /ws/market/private?stream=global.tickers
```

私有行情流需要与私有 HTTP 接口相同的认证会话上下文。
客户端必须支持重连、退避和服务端主动断开。
网关接受 WebSocket 升级请求，握手成功返回 `101 Switching Protocols`。

## 认证接口清单

| 请求方法 | 公共路径 | 权限 |
| --- | --- | --- |
| `GET` | `/api/auth/identity/configs` | 公开 |
| `GET` | `/api/auth/identity/ping` | 公开 |
| `POST` | `/api/auth/identity/sessions` | 公开 |
| `DELETE` | `/api/auth/identity/sessions` | 用户 |
| `POST` | `/api/auth/identity/users` | 公开 |
| `GET` | `/api/auth/identity/users/register_geetest` | 公开 |
| `POST` | `/api/auth/identity/users/email/generate_code` | 公开 |
| `POST` | `/api/auth/identity/users/password/generate_code` | 公开 |
| `POST` | `/api/auth/identity/users/password/confirm_code` | 公开 |
| `GET` | `/api/auth/public/configs` | 公开 |
| `GET` | `/api/auth/public/configs/auth0` | 公开 |
| `GET` | `/api/auth/public/ping` | 公开 |
| `GET` | `/api/auth/public/time` | 公开 |
| `GET` | `/api/auth/public/version` | 公开 |
| `POST` | `/api/auth/public/password/validate` | 公开 |

`/api/auth/public/password/validate` 返回密码熵值，可用于注册和改密表单的强度提示。
`/api/auth/public/*` 下还有一个第三方审核回调路径，由服务端接收，前端不要调用。

`/api/auth/identity/users/email/generate_code` 和
`/api/auth/identity/users/password/generate_code` 无论邮箱是否已注册都返回 `201`，
这是为了避免账号枚举。前端不能用返回码判断邮箱是否存在，
提示文案应统一写成「如果该邮箱已注册，验证码已发送」。

## 用户资源接口清单

| 请求方法 | 公共路径 | 权限 |
| --- | --- | --- |
| `GET, POST` | `/api/auth/resource/api_keys` | 用户 |
| `PATCH, DELETE` | `/api/auth/resource/api_keys/:id` | 用户 |
| `GET` | `/api/auth/resource/labels` | 用户 |
| `POST` | `/api/auth/resource/documents` | 用户 |
| `POST` | `/api/auth/resource/otp/enable` | 用户 |
| `POST` | `/api/auth/resource/otp/generate_qrcode` | 用户 |
| `POST` | `/api/auth/resource/phones` | 用户 |
| `POST` | `/api/auth/resource/phones/send_code` | 用户 |
| `POST` | `/api/auth/resource/phones/verify` | 用户 |
| `POST` | `/api/auth/resource/profiles` | 用户 |
| `GET` | `/api/auth/resource/users/activity/:topic` | 用户 |
| `GET, PUT` | `/api/auth/resource/users/me` | 用户 |
| `PUT` | `/api/auth/resource/users/password` | 用户 |

`/api/auth/resource/users/activity/:topic` 的 `:topic` 是必填路径段，
可用值为 `all`、`session`、`password`、`otp`；缺少该段会返回 `404`。
该接口只返回**当前登录用户**自己的活动记录；查看全站用户活动属于管理端接口。
对应 topic 下没有记录时返回 `422` 和 `resource.user.no_activity`，这是正常情况，
前端按空列表处理即可。

## 账户与钱包接口清单

| 请求方法 | 公共路径 | 权限 |
| --- | --- | --- |
| `GET` | `/api/exchange/account/balances` | 用户 |
| `GET` | `/api/exchange/account/balances/:currency` | 用户 |
| `GET, POST` | `/api/exchange/account/beneficiaries` | 用户 |
| `DELETE` | `/api/exchange/account/beneficiaries/:id` | 用户 |
| `PATCH` | `/api/exchange/account/beneficiaries/:id/activate` | 用户 |
| `POST, PATCH` | `/api/exchange/account/beneficiaries/:id/resend_pin` | 用户 |
| `GET` | `/api/exchange/account/deposit_address/:currency` | 用户 |
| `GET` | `/api/exchange/account/deposits` | 用户 |
| `GET` | `/api/exchange/account/transactions` | 用户 |
| `GET, POST` | `/api/exchange/account/withdraws` | 用户 |

`/api/exchange/account/deposit_address/:currency` 在地址尚未生成时返回 `200`，
但响应体中 `address` 为 `null` 且 `state` 为 `pending`：

```json
{ "currencies": ["trx", "usdt"], "address": null, "state": "pending" }
```

前端必须处理这个中间态（显示生成中并轮询），不能假设 `200` 就一定有地址。
`/api/exchange/account/balances` 的每个币种条目里也内嵌了 `deposit_address`，
拉取余额列表时可以一并拿到地址，不必对每个币种单独请求。

`/api/exchange/account/balances/:currency` 在该用户尚无对应币种账户记录时返回
`404` 和 `record.not_found`——**即使该币种出现在 `/balances` 列表里也一样**。
账户记录是首次入账时才创建的，所以新用户对所有币种都会拿到 `404`。
前端应优先从 `/balances` 列表读取余额，或把这里的 `404` 当作余额为零处理，
不要显示成「币种不存在」。

## 交易接口清单

| 请求方法 | 公共路径 | 权限 |
| --- | --- | --- |
| `GET, POST` | `/api/exchange/market/orders` | 用户 |
| `POST` | `/api/exchange/market/orders/:id/cancel` | 用户 |
| `POST` | `/api/exchange/market/orders/cancel` | 用户 |
| `GET` | `/api/exchange/market/trades` | 用户 |

`POST /api/exchange/market/orders/cancel` 不带 `market` 参数时会撤销当前用户
**全部**未成交委托，调用前请确认交互上有明确的二次确认。

下单接口的归属会随撮合服务的部署方式变化：当前部署下 `POST /api/exchange/market/orders`
可用；如果后端切换为独立撮合服务，该路径的 POST 会被关闭并改由
`/api/liquidity/*` 承接。前端封装下单时请把这个 URL 收敛到一处，方便后续切换。
切换前后端会提前通知，读取类接口（委托列表、成交列表）不受影响。

## 公开行情接口清单

| 请求方法 | 公共路径 | 权限 |
| --- | --- | --- |
| `GET` | `/api/exchange/public/currencies` | 公开 |
| `GET` | `/api/exchange/public/markets` | 公开 |
| `GET` | `/api/exchange/public/markets/tickers` | 公开 |
| `GET` | `/api/exchange/public/markets/:market/tickers` | 公开 |
| `GET` | `/api/exchange/public/markets/:market/order-book` | 公开 |
| `GET` | `/api/exchange/public/markets/:market/k-line` | 公开 |
| `GET` | `/api/exchange/public/markets/:market/trades` | 公开 |
| `GET` | `/api/exchange/public/member-levels` | 公开 |
| `GET` | `/api/liquidity/public/markets` | 公开（当前不可用，见「当前不可用的接口」） |

## 业务与行情流接口清单

| 请求方法 | 公共路径 | 权限 |
| --- | --- | --- |
| `GET, POST` | `/api/business/customization` | 公开/用户（当前不可用，见「当前不可用的接口」） |
| WebSocket | `/ws/market/public` | 公开 |
| WebSocket | `/ws/market/private` | 用户 |

## 管理与扩展接口清单

| 接口区域 | 公共路径 | 状态 |
| --- | --- | --- |
| 管理接口 | `/api/auth/admin/*` | 已配置角色权限，仅管理端使用。 |
| 交易管理接口 | `/api/exchange/admin/*` | 已配置角色权限，仅管理端使用。 |
| 流动性管理接口 | `/api/liquidity/admin/*` | 已配置角色权限；当前不可用，见「当前不可用的接口」。 |
| 业务引擎扩展 | `/api/engine/*` | 当前不可用，见「当前不可用的接口」。 |

管理接口的权限按角色细分，同一个管理员账号并非对所有子路径都有权限。
已实测的两种拒绝方式：

- 部分子路径仅最高权限角色可访问，其他管理角色返回 `401` 和
  `authz.invalid_permission`（这是权限配置的预期结果，不是登录态失效）。
- 交易管理接口还有服务端自己的能力校验，权限不足时返回 `403` 和
  `admin.ability.not_permitted`。

管理端前端应把这两种响应都渲染成「无此操作权限」，不要触发重新登录。
普通用户账号访问管理接口同样返回 `401` 和 `authz.invalid_permission`（已实测）。
如果前端有统一的「遇到 `401` 就登出」逻辑，请把 `authz.invalid_permission` 和
`jwt.decode_and_verify` 这两个错误码排除掉，否则一次误调用会把用户踢下线。

## 当前不可用的接口

以下公共路径在网关上已经配置好，但对应的后端服务在当前部署中没有运行。
请前端**先不要接入**这几个路径，待后端确认服务上线后再开始联调。

| 公共路径 | 现状 |
| --- | --- |
| `/api/liquidity/*` | 流动性服务在当前项目配置中未启用；公开、市场和管理三组路径全部不可用。 |
| `/api/business/*` | 业务扩展服务当前不在启动流程内，`/api/business/customization` 暂不可用。 |
| `/api/engine/*` | 业务引擎扩展服务在当前部署中不存在，该组路径暂不可用。 |

这三组路径的返回码分两种情况，实测如下：

- `*/public/*` 子路径不需要认证，请求直接到达路由层，返回 `503`。
- 其余路径需要认证，无凭据时先被认证层拦下返回 `401`；即使带上有效凭据，
  也会在路由层因上游不可达而失败。所以看到 `401` 不代表凭据有问题。

这几组路径保留在文档中是为了固定对外契约：服务上线后路径不会再变，
前端接入时无需改动调用地址。上线状态以 `docs/gateway-path-management.md` 为准。

## 排查提示

路径写错时的返回码取决于前缀：

- 前缀本身不存在（例如 `/api/exchange/nonexistent`）：返回 `404`，响应体为空。
- 前缀存在但后面的资源写错（例如 `/api/exchange/market/bogus`）：
  需要认证的前缀会先返回 `401`，带上有效凭据后才会返回 `404`。

也就是说，`401` 有可能只是路径拼错，不一定是登录态问题；
排查时先确认前缀与本文档一致，再检查凭据。

## 不纳入清单的接口

- 钱包服务和链服务 Worker 接口属于内部服务接口。
- 消息队列管理和事件发布接口属于基础设施接口。
- 外部行情和区块链节点服务接口属于外部依赖。
