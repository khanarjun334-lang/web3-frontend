# 前端接口调用说明

本文档是前端客户端的公开接口调用约定。
新代码必须使用本文档中的公共路径。

## 基础地址

使用当前页面的 origin，不要硬编码后端服务域名。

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

## Solana 个人发币与 Listing

Solana 个人发币和交易挂牌是两个独立流程。新申请默认使用 `launch_profile=curve`；
旧的 `launch_profile=standard` 发行完成后发行方获得总供应量的 `100%`，该入口进入
逐步淘汰阶段。发行接口不创建交易市场、不提供报价资产，也不承诺自动做市。
选择 `launch_profile=curve`（pump.fun 风格联合曲线，见下文
「联合曲线发币（curve launch profile）」）时，全部供应量在发行时铸入链上曲线 vault，
发行方通过可选的发行者优先买入获得初始持仓。

Listing 默认保持 disabled。曲线市场登记时已校验链上 `Migrated` 状态、mint 一致性、
finalized 观测 slot 和观测新鲜度；社区市场只能由专用交接接口启用，通用 Market
创建、直接启用或改标签路径都会被应用层门禁拦截。完整的 Token/quote 库存证明、
treasury 到热钱包交接、内部账务对账和运营风控尚未自动化，因此前端不得把“已登记”
或 `verified` 解释为可交易。

详细的状态、资金前置条件和验收规则见 [Solana 个人发币产品契约](solana-token-issuance-product-contract.md)。
执行阶段和当前实现边界见 [联合曲线交易实现计划](curve-trading-implementation-plan.md)。
人工测试编号、配置矩阵和最终 PASS/FAIL 判定见
[Solana 发币功能测试标准与验收要求](solana-token-issuance-test-standard.md)。

发币申请已支持 `launch_profile=curve`（联合曲线发行，见下文）。联合曲线的**买卖交易**
不属于发币接口，也不得复用 `/api/exchange/market/orders`、`/register-market` 或
现货撮合订单簿状态模拟曲线交易。曲线买卖已通过**独立的 curve 接口**开放（见下文
「联合曲线行情与交易」小节）：行情公开、交易走用户 Solana 钱包直签，成交以
finalized 链上交易为准。前端不得把 `verified`、Currency 登记或 disabled Market
登记显示为“可交易”。曲线的毕业与迁移是治理多签动作，迁移完成后的 Currency/Market
登记与启用是管理端动作（见下文「毕业、迁移与上市场」）。

### Metadata 上传与公开读取

Metadata 是发币申请的可选项。平台在 `sponsored + chain_fee_payer=platform` 时按
全局开关和数据库用户权限决定当前用户是否可以使用 Metadata；没有权限记录时默认
不向任何 sponsorship 用户开放。用户自己支付链上 gas，或选择 `service_fee` 并完成
服务费支付时，可以使用 Metadata。所有用户都可以不填写 Metadata 直接发币。
`launch_profile=curve` 不再强制 Metadata（见下文
「联合曲线发币（curve launch profile）」）。前端不得让用户直接提交任意外部
`metadata_uri`；如果使用
Metadata，challenge 中的 URI 必须使用上传接口返回的值，并且属于当前用户。

```http
GET /api/exchange/account/token-issuances/policy
```

示例响应：

```json
{
  "metadata_enabled": false,
  "platform_sponsorship_enabled": true,
  "sponsorship_metadata_enabled": false,
  "user_paid_metadata_enabled": true,
  "service_fee_metadata_enabled": true,
  "admin_review_required": true,
  "default_fee_mode": "sponsored",
  "allowed_fee_modes": ["sponsored", "service_fee"],
  "fee_mode": "sponsored",
  "service_fee_required": false,
  "service_fee_amount": "10",
  "service_fee_currency": "usdt",
  "service_fee_options": {
    "sol": "0.05",
    "usdt": "10"
  },
  "service_fee_currencies": ["sol", "usdt"],
  "platform_subsidy_limit_per_user": 1,
  "platform_subsidy_bonus": 0,
  "platform_subsidy_limit": 1,
  "platform_subsidy_used": 0,
  "platform_sponsorship_quota_available": true,
  "sponsorship_fallback_chain_fee_payer": null,
  "sponsorship_fallback_enabled": false,
  "payment_profiles": [
    "sponsored_platform",
    "service_fee_platform",
    "service_fee_plus_external_initial_buy",
    "external_wallet"
  ],
  "initial_buy_funding_payers": ["none", "issuer"],
  "payment_status": "not_required",
  "default_chain_fee_payer": "platform",
  "allowed_chain_fee_payers": ["platform", "issuer"],
  "default_launch_profile": "curve",
  "allowed_launch_profiles": ["standard", "curve"],
  "standard_launch_enabled": true,
  "standard_launch_deprecated": true
}
```

`admin_review_required` 为 `true` 时，申请创建后处于 `pending`，必须经管理员
审核；为 `false` 时直接进入 `prepared`。生产默认关闭逐笔人工审核：服务端完成参数、
钱包归属、费用、Metadata 完整性和链上前置检查后，由发行执行 worker 自动推进正常
状态机。只有风险策略命中、链上异常、用户钱包签名或双 RPC 终态不一致时才停留在
待处理状态。管理员仍可通过审核接口对特定发行进行人工处置。当平台代付关闭或当前
用户的 sponsorship 额度已用完时，服务端拒绝新的
`sponsored + chain_fee_payer=platform` 请求，不会静默改成 issuer。开启平台代付且额度可用时，
`fee_mode=sponsored + chain_fee_payer=platform` 对用户免费，每个用户最多创建
`platform_subsidy_limit` 次申请；该值由基础额度
`platform_subsidy_limit_per_user` 与运营追加的 `platform_subsidy_bonus` 相加得出，
幂等重试不会重复占用额度。`platform_sponsorship_quota_available` 表示当前用户是否
没有自动 fallback；客户端应让用户明确选择 `chain_fee_payer=issuer` 后重试。
`chain_fee_payer=issuer` 时用户自己支付链上 gas，不占用免费额度；前端应在创建前
明确展示实际 Gas payer，发行者付费路径只要求当前发行交易的发行者钱包签名，不应
要求管理员逐步点击每个链上步骤；
issuer 自费的 curve 组合交易可以省略独立的 ownership challenge，后端会在接收并验证
该笔 Solana 交易时确认发行者钱包控制权；平台代付仍必须使用 challenge 签名。
`fee_mode` 为 `service_fee` 时，用户先完成服务费支付，且 `chain_fee_payer` 必须为
`platform`；平台 payer 代付链上 Gas/rent，也不占用免费额度。若同时填写
`initial_buy_quote_raw`，服务费仍从站内余额扣除，但创世买入本金由发行者外部钱包
支付，因此需要一次 `signTransaction`。`service_fee + issuer` 被服务端拒绝，避免
用户既支付服务费又承担发币链上 Gas/rent。完全由用户承担链上费用的路径应使用
`fee_mode=sponsored + chain_fee_payer=issuer`。

平台代付活动和用户额外额度都是运行时运营策略。活动开关或单个用户额度发生变化
后，下一次请求立即读取最新数据库状态，不需要重启后端服务或发币 worker。配置中的
`platform_sponsorship_enabled`、`platform_subsidy_bonus_by_user` 仅用于默认值和
初始化策略。

Metadata 白名单由数据库运行时策略控制。数据库没有该用户的权限记录时，平台代付
路径默认拒绝 Metadata；管理员新增或撤销用户权限后，下一次 Metadata 上传、
challenge 或发币申请立即使用最新状态，不需要重启服务：

```http
GET /api/exchange/admin/token-issuances/metadata-access/:user_id
POST /api/exchange/admin/token-issuances/metadata-access/:user_id
```

请求体：

```json
{ "enabled": true }
```

将 `enabled` 设为 `false` 可撤销权限。该接口需要交易管理权限，`user_id` 为
站内数字用户 ID（数字 Member ID）。

管理员可查询或实时切换平台代付活动：

```http
GET /api/exchange/admin/token-issuances/sponsorship-policy
POST /api/exchange/admin/token-issuances/sponsorship-policy
```

切换请求：

```json
{ "enabled": false }
```

管理员可查询用户额度并授予额外次数：

```http
GET /api/exchange/admin/token-issuances/sponsorship-quotas/:user_id
POST /api/exchange/admin/token-issuances/sponsorship-quotas/:user_id/grant
```

授予请求：

```json
{ "additional_count": 3 }
```

上述接口需要交易管理权限。`user_id` 为站内数字用户 ID（数字 Member ID）；额外次数只增加
`sponsored + chain_fee_payer=platform` 的额度。

当前版本支持官方配置的多种服务费币种，当前默认提供 `sol` 和 `usdt` 两个选项。
`service_fee_options` 映射币种和金额，`service_fee_currency` 是默认币种。用户选择
的币种必须来自 `service_fee_currencies`；服务端会根据映射覆盖金额，并将最终币种
和金额写入 challenge 摘要及发行申请快照。`service_fee` 与 `sponsored` 可以同时
出现在 `allowed_fee_modes` 中，不需要重启切换业务模式。

```http
POST /api/exchange/account/token-issuances/metadata
Content-Type: multipart/form-data
```

表单字段：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `name` | string | 是 | 代币名称，最多 32 bytes |
| `symbol` | string | 是 | 代币符号，最多 10 bytes |
| `description` | string | 否 | 最多 1000 bytes |
| `external_url` | string | 否 | HTTP(S) URL |
| `attributes` | JSON array | 否 | 最多 100 个属性 |
| `fee_mode` | string | 否 | `sponsored` 或 `service_fee`，用于声明 Metadata 使用场景 |
| `chain_fee_payer` | string | 否 | `platform` 或 `issuer`，用户自付 gas 时填 `issuer` |
| `logo` 或 `image` | file | 是 | PNG、JPEG、GIF 或 WebP，最多 2 MiB |
| `idempotency_key` | string | 否 | 也可使用 `X-Idempotency-Key` |

成功响应为 `201`，重复请求会返回 `reused: true`：

```json
{
  "metadata_id": "<64-hex-public-id>",
  "metadata_uri": "https://<public-host>/api/exchange/public/token-metadata/<64-hex-public-id>",
  "metadata_sha256": "<sha256>",
  "image_uri": "https://<public-host>/api/exchange/public/token-metadata/<64-hex-public-id>/assets/<logo-or-image.ext>",
  "image_sha256": "<sha256>",
  "reused": false
}
```

公开读取不需要认证：

```http
GET /api/exchange/public/token-metadata/:id
GET /api/exchange/public/token-metadata/:id/assets/:asset_name
GET /api/exchange/public/token-metadata/:id/assets/content
```

`:id` 是响应中 `metadata_uri` 最后一段的 64 位十六进制公开标识；
`assets/content` 是兼容读取别名，优先使用响应中的 `image_uri`。
图片接口返回上传时的原始二进制内容和对应的 `Content-Type`，不是 JSON；
前端应直接将 `image_uri` 用作图片资源地址，不要再次拼接或改写文件扩展名。

公开 JSON 和图片 URL 必须在 challenge、链上 Metadata 交易及 Local Wallet
重新抓取期间持续可访问。生产环境必须使用 HTTPS；本地 HTTP 仅用于明确配置的
开发环境验收，不得据此放宽主网策略。

注意：创建 challenge 和提交申请时，请求中的 `name` 和 `symbol` 必须与上传
Metadata 时使用的值完全一致；不一致返回 `422` 和
`token_issuance.metadata.identity_mismatch`。

### 创建发币申请

```http
POST /api/exchange/account/token-issuances
Content-Type: application/json
```

`metadata_uri` 和 `metadata_expected_sha256` 可以同时省略；如果填写 Metadata，
两者必须成对出现，并使用 Metadata 上传接口返回的值。服务端策略决定 `fee_mode`、
服务费金额、币种、审核和免费额度。客户端只能从 `allowed_fee_modes` 中选择
`fee_mode`，不能覆盖服务端金额。
当 `fee_mode` 为 `service_fee` 时，客户端不需要再手工创建或填写支付单号。
用户选择币种后，调用服务端自动扣款接口；接口返回的 `payment_id` 再带入
challenge 和发行请求。服务端只接受策略中的币种，并自行计算真实金额。

```http
POST /api/exchange/account/token-issuances/fee-payments/charge
Content-Type: application/json
```

请求：

```json
{
  "currency": "usdt",
  "idempotency_key": "launch-client-key"
}
```

响应中的 `payment_id` 就是后续请求需要的
`service_fee_payment_id`。`idempotency_key` 必须在同一笔发行的重试中保持不变；
服务端会将用户、币种、金额和发行幂等键绑定，重复调用不会重复扣款。

使用 `service_fee` 时，推荐顺序为：

```text
GET policy
  -> 选择 fee_mode 和币种
  -> POST fee-payments/charge（服务端扣款并返回 payment_id）
  -> POST challenge（带 payment_id）
  -> 签名 challenge
  -> POST token-issuances（保持费用字段不变）
```

服务端根据策略重新计算金额和币种；客户端提交的
`service_fee_amount` 会被忽略并不会进入最终费用快照。支付记录 ID 会进入
challenge/发行参数摘要，不能在签名后替换。

服务费扣款和 `paid` 状态写入均由服务端在同一内部账务流程中完成，用户端不得
直接写入 `paid` 状态。余额不足时扣款接口返回
`token_issuance.fee_payment.insufficient_balance`，不会创建成功支付记录。
用户可查询自己的支付状态：

```http
GET /api/exchange/account/token-issuances/fee-payments/:id
```

发行申请只接受状态为 `paid` 且尚未消费的支付记录。审核开启时，提交申请会先将
支付记录变为 `reserved`，审核通过后才变为 `consumed`；未开启审核时，提交成功
后直接变为 `consumed`。管理员拒绝申请时，支付记录进入 `refund_pending`，由受信任
的账务退款任务完成退款后变为 `refunded`。同一支付记录不能用于第二笔发行。

服务费扣款和退款必须由服务端内部账务适配器执行，不能由客户端直接改写支付状态。
扣款使用发行幂等键作为业务幂等依据，退款使用支付记录 ID 作为幂等依据；账务系统
应保证重复请求不会重复记账，并与支付记录更新使用同一事务，或提供可重放的对账任务
处理账务成功但支付记录更新失败的情况。

创建申请时默认 `launch_profile=curve`；选择旧的 `standard` profile 或提交
联合曲线参数时额外提交
`launch_profile` 与 `initial_buy_quote_raw`，语义、示例和错误码见下文
「联合曲线发币（curve launch profile）」。

### 发行者钱包交易签名与广播

连接外部钱包只建立钱包连接，不会自动签名链上交易。对于
`launch_profile=curve` 且最终 `chain_fee_payer=issuer` 的组合发行路径，服务端会
异步构建一笔包含 Mint 创建、发行者 ATA、可选 Metadata、CreateCurve 和可选创世
买入的 Legacy Solana 交易。用户只需要对这**一笔交易**调用外部钱包的
`signTransaction`，然后提交完整签名交易；不需要再为同一笔发行调用
`signMessage` 或重复签署其他发行步骤。`signMessage` 仅用于平台代付、standard
或其他仍启用 ownership challenge 的路径。

创建申请后，worker 可能需要短暂时间准备交易。前端应按以下顺序处理：

```text
POST /api/exchange/account/token-issuances
  -> 轮询 GET /api/exchange/account/token-issuances/:id
     直到 state=awaiting_user_signature
  -> GET /api/exchange/account/token-issuances/:id/pending-transaction
  -> 对响应中的 transaction 调用外部钱包 signTransaction
  -> POST /api/exchange/account/token-issuances/:id/submit-signed-transaction
  -> 轮询 GET /api/exchange/account/token-issuances/:id
     直到 verified，或进入 rejected/manual_review
```

`pending-transaction` 返回的是服务端持久化的当前待签交易快照，成功返回
`transaction`（通常同时存在 `partially_signed_transaction`）、
`step_name`、`idempotency_key`、`parameter_digest`、`issuer_wallet`、
`chain_fee_payer`、`recent_blockhash` 和 `prepared_transaction_message_sha256`。读取接口
只返回当前持久化快照，不会因为普通轮询自动更换交易。显式使用 `refresh=true` 时，服务端会
重建过期的待签交易并返回新快照；前端必须丢弃此前缓存的交易，改用刷新响应中的交易。前端必须使用同一响应
中的交易及其关联字段提交，不能混用之前请求缓存的交易、
`idempotency_key` 或 `parameter_digest`，也不能在签名后再次调用会推进执行步骤的
接口来“刷新”交易。
如果签名提交已经完成，重复读取该接口返回
`user_signature_status=submitted`（HTTP 200），且不再返回可供钱包签名的交易；
前端应停止签名流程并继续轮询发行详情。

外部钱包签名要求：

- 当前钱包地址必须等于响应中的 `issuer_wallet`，且用户应确认钱包网络为服务端
  构建交易对应的 Devnet（当前发行接口固定为 Devnet）；
- 将 `transaction` 从 Base64 解析为 Solana `Transaction` 后调用
  `signTransaction`；
- 钱包返回的交易必须保留服务端原始 `message` 和已有平台签名，只补齐发行者钱包
  对应的签名槽位。不得重新构造指令、替换 blockhash、改变账户顺序或改变任何
  签名槽位；
- 将钱包返回的完整交易重新编码为 Base64 后原样提交。后端会校验交易 message、
  签名者、发行记录、幂等键和参数摘要，不能通过客户端改写绕过校验。

```http
GET /api/exchange/account/token-issuances/:id/pending-transaction
```

示例响应：

```json
{
  "issuance_id": "123",
  "step_name": "create-mint",
  "idempotency_key": "<issuance-idempotency-key>:create-mint",
  "parameter_digest": "<64-hex-digest>",
  "chain_fee_payer": "issuer",
  "issuer_wallet": "<issuer-solana-public-key>",
  "partially_signed_transaction": "<base64>",
  "transaction": "<same-base64-transaction>",
  "recent_blockhash": "<base58-blockhash>",
  "prepared_transaction_message_sha256": "<64-hex-sha256>",
  "user_signature_status": "awaiting_user_signature",
  "created_at": "<timestamp>"
}
```

```http
POST /api/exchange/account/token-issuances/:id/submit-signed-transaction
Content-Type: application/json

{
  "step_name": "create-mint",
  "idempotency_key": "<from-pending-transaction>",
  "parameter_digest": "<from-pending-transaction>",
  "prepared_transaction_message_sha256": "<from-pending-transaction>",
  "signed_transaction": "<base64-complete-signed-transaction>"
}
```

提交接口返回 `200` 只表示服务端已接受并提交该链上步骤，不等于 Solana
`finalized` 或发行状态 `verified`。前端必须继续轮询发行详情。钱包拒绝签名时只
保留当前待签交易；用户取消后可以重新对同一快照签名。若服务端返回
`token_issuance.user_signature.invalid_user_signature`，尤其包含
`signed transaction message does not match prepared transaction`，说明提交的交易
不是当前 local wallet 待签交易，或客户端在签名/拼装过程中改变了 message；服务端会先
持久化 local wallet 当前快照并返回 `resign_required`，不得重提交旧的 signed transaction，
应重新读取当前 `pending-transaction` 并只对该交易签名。
若返回 `blockhash_expired` 或 `resign_required`，服务端可能已保存新 blockhash 的
待签交易，前端应重新 GET 后再签名。

### 联合曲线发币（curve launch profile）

`launch_profile=curve` 把发行的最后一步换成单笔原子的链上 `launch_curve` 交易：
创建曲线 PDA vault、把 `100%` 总供应量一次性铸入 token vault、撤销 mint/freeze
authority 并将曲线置为 `Active`。与 `standard` 的差异：

- 发行方不再直接获得全部供应量，响应中的 `issuer_allocation` 固定返回 `0`；
- Metadata 可选：提交 Metadata 时必须携带通过上传接口获得的 `metadata_uri` 和
  `metadata_expected_sha256`，不提交时跳过 Metadata 链上交易；
- 仅支持 Solana 网络（`launch_profile=curve` 只接受 Solana devnet/mainnet）；当前发币
  接口的 `network` 固定为 `devnet`，其他值返回 `422`；
- 发行者可在同一笔 `launch_curve` 交易内附带一笔优先买入
  （`initial_buy_quote_raw`，lamports 计的 SOL 金额）。曲线创建与优先买入在同一
  交易内原子完成，链上不存在任何第三方抢跑这第一笔买入的窗口；买入所得 token
  直接转入发行者 token ATA；
- 优先买入不设置独立产品上限；请求值必须是 `0..2^64-1` 的 lamports 非负整数，
  并由发行者外部钱包支付买入金额和该笔交易 Gas。是否进入毕业相关状态以链上程序
  的真实规则和 finalized 观测为准；
- 虚拟储备固定 `virtual_quote_reserve=1000000000`、
  `virtual_token_reserve=total_supply`；费率与毕业阈值沿用链上全局
  `GlobalConfig`（当前 100bps、creator share 2500bps、毕业阈值 1000000000
  lamports 即 1 SOL），单次发行不可自定义。

#### 联合曲线发币的四种付款模式（Payment Modes）与参数契约

系统现已全量支持四种发币支付组合模式（`payment_profile`）：

| 模式 | 模式代号 (`payment_profile`) | 服务费模式 (`fee_mode`) | Gas 代付方 (`chain_fee_payer`) | 首买资金方 (`initial_buy_funding_payer`) | 创世首买 (`initial_buy_quote_raw`) | 链上待签步骤 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **A. 平台全额补贴（活动期）** | `sponsored_platform` | `"sponsored"` | `"platform"` | `"none"` | 固定为 `0` | **无**（平台 Worker 全自动代付并推进） |
| **B. 站内扣服务费（用户可选，但并不主推）** | `service_fee_platform` | `"service_fee"` | `"platform"` | `"none"` | 固定为 `0` | **无**（平台 Worker 全自动代付并推进） |
| **C. 站内扣费 + 外部首买（同B）** | `service_fee_plus_external_initial_buy` | `"service_fee"` | `"platform"` | `"issuer"` | `> 0`（lamports） | **仅 `launch-curve` 步骤**（平台代付 Gas/Rent，外部钱包出自购 SOL 并签名） |
| **D. 外部钱包全额自付（常驻且主要模式）** | `external_wallet` | `"sponsored"` | `"issuer"` | 可选 `"none"` 或 `"issuer"` | 可选 `0` 或 `> 0` | **`create-mint` 与 `launch-curve` 步骤**（外部钱包自付所有 Gas/Rent 及首买） |

##### 模式 A：平台全额补贴 (`sponsored_platform`)
- **适用场景**：用户拥有平台补贴额度，免收服务费，链上 Gas 全部由平台代付。
- **请求字段**：
  - `fee_mode`: `"sponsored"`
  - `chain_fee_payer`: `"platform"`
  - `initial_buy_quote_raw`: `0` 或省略
- **流程**：用户仅需对 challenge 完成 1 次钱包所有权离线签名；提交申请后，后端 Worker 会全自动在链上创建 Mint、ATA、创建曲线，最终自动流转至 `verified` 状态并开放曲线交易。

##### 模式 B：站内扣服务费，平台代付 Gas，无首买 (`service_fee_platform`)
- **适用场景**：用户在平台内有 SOL/USDT 余额，扣除 0.05 SOL（或 10 USDT）服务费，链上 Gas 全部由平台代付，不附加创世首买。
- **前置步骤**：调用 `POST /api/exchange/account/token-issuances/fee-payments/charge` 扣除服务费，获取 `payment_id`：
  ```http
  POST /api/exchange/account/token-issuances/fee-payments/charge
  Content-Type: application/json

  {
    "currency": "sol",
    "idempotency_key": "<uuid>"
  }
  ```
  响应（`201 Created`）：
  ```json
  {
    "id": 8,
    "payment_id": "8",
    "currency": "sol",
    "amount": "0.05",
    "service_fee_amount": "0.05",
    "service_fee_currency": "sol",
    "state": "succeeded"
  }
  ```
- **请求字段**：
  - `fee_mode`: `"service_fee"`
  - `chain_fee_payer`: `"platform"`
  - `service_fee_currency`: `"sol"`
  - `service_fee_payment_id`: `<payment_id>`（如 `"8"`）
  - `initial_buy_quote_raw`: `0` 或省略
- **流程**：先扣除服务费取得 `payment_id`，带入 challenge 获取签名原文并由发行者钱包离线签名，提交申请后由后端 Worker 自动推进链上流程至 `verified`。

##### 模式 C：站内扣服务费 + 外部钱包自付创世买入 (`service_fee_plus_external_initial_buy`)
- **适用场景**：服务费从站内余额扣除，链上创建 Mint / ATA / Curve 的 Gas 与 Rent 全部由平台代付；同时发行者希望在建池交易中执行创世首买（防夹），首买本金 SOL 由外部钱包自行支付。
- **前置步骤**：调用 `POST fee-payments/charge` 扣除服务费获取 `payment_id`。
- **请求字段**：
  - `fee_mode`: `"service_fee"`
  - `chain_fee_payer`: `"platform"`
  - `service_fee_currency`: `"sol"`
  - `service_fee_payment_id`: `<payment_id>`
  - `initial_buy_quote_raw`: `<lamports>`（必须 `> 0`，例如 `5000000` 即 0.005 SOL）
- **流程**：
  1. 扣费并完成 challenge 签名后创建发币申请；
  2. 后端 Worker 自动完成 `create-mint` 与 `prepare-atas` 步骤（由平台代付 Gas）；
  3. 执行到 `launch-curve` 时，发币状态暂停在 `state: "awaiting_user_signature"`；
  4. 前端调用 `GET /api/exchange/account/token-issuances/:id/pending-transaction` 拉取待签交易。响应中：
     - `chain_fee_payer`: `"platform"`（平台代付 Gas）
     - `initial_buy_funding_payer`: `"issuer"`（用户外部钱包出资首买）
     - `prepared_transaction_message_sha256`: 待签消息校验哈希
     - `transaction`: 平台 fee payer 已预签名的 Legacy 交易 Base64
  5. 唤起外部钱包（Phantom / Solflare 等）由用户对该交易补齐签名（外部钱包扣除 initial buy SOL 本金，不承担 Gas）；
  6. 前端将补签后的完整 Base64 交易通过 `POST /api/exchange/account/token-issuances/:id/submit-signed-transaction` 提交回后端；
  7. 服务端广播上链确认后，自动铸造代币并划入发行者 ATA，状态推进至 `curve_launched` -> `finalized` -> `verified`。

> **💡 联合曲线手续费分成与创作者权益说明（全部 4 种模式通用）**：
> - 无论采用何种出资模式（即使 Gas 和 Rent 由平台代付的模式 A / B / C），链上 Solana Bonding Curve 合约在创建曲线（`CreateCurve`）时均已将出资账户（Payer）与收益接收账户（Creator）完全解耦；
> - 链上曲线状态的 `state.creator` 始终严格绑定为发行者的外部钱包地址（`issuer_wallet`）；
> - 后续所有内盘交易中，产生的每笔手续费（标准费率 1%）中的 **25% 创作者分成（2500 bps）**，均由链上智能合约原生直接划转至用户的外部钱包，无须平台人工审核，实时到账；其余 75% 归属平台国库。
> - 若待签名交易因用户等待时间较长导致 blockhash 过期，调用 `GET pending-transaction` 会自动重新生成最新 blockhash 并对平台部分签名，前端亦可主动传 `GET pending-transaction?refresh=true` 触发刷新。

##### 模式 D：外部钱包全额自付，支持可选创世买入 (`external_wallet`)
- **适用场景**：发行者外部钱包全额自付链上 Gas/Rent；免站内服务费；可选择在创建曲线的同时执行原子首买（Genesis Buy），防止第三方机器人抢跑。
- **请求字段**：
  - `fee_mode`: `"sponsored"`
  - `chain_fee_payer`: `"issuer"`
  - `initial_buy_quote_raw`: `<lamports>`（可选 `0` 或 `> 0`）
- **流程**：
  1. 申请提交成功后，轮询发币详情 `GET /api/exchange/account/token-issuances/:id`；
  2. 当 `state: "awaiting_user_signature"` 时，调用待签名接口：
     ```http
     GET /api/exchange/account/token-issuances/:id/pending-transaction
     ```
     获取 `transaction`（Base64 编码）、`step_name`、`idempotency_key`、`parameter_digest` 及 `prepared_transaction_message_sha256`；
  3. 前端调用钱包 Adapter 对复合交易签名（详见下文「外部钱包标准签名指引」）；
  4. 提交签名至服务端广播上链：
     ```http
     POST /api/exchange/account/token-issuances/:id/submit-signed-transaction
     Content-Type: application/json

     {
       "step_name": "<from-pending-transaction>",
       "idempotency_key": "<from-pending-transaction>",
       "parameter_digest": "<from-pending-transaction>",
       "prepared_transaction_message_sha256": "<from-pending-transaction>",
       "signed_transaction": "<base64-signed-tx>"
     }
     ```
  5. 交易广播上链并 Finalize 后，发币状态自动更新为 `verified`。

请求字段：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `launch_profile` | string | 否 | `curve`（默认）或过渡期的 `standard` |
| `initial_buy_quote_raw` | integer | 否 | curve 时的发行者优先买入 SOL 金额，lamports，`0..2^64-1`；`standard` 时必须为 `0` 或省略 |

`launch_profile` 与 `initial_buy_quote_raw` 参与 challenge 的参数摘要
（`parameter_digest`），因此创建 challenge 时必须传与最终提交完全相同的值，否则
所有权签名校验失败。curve 申请的 challenge 请求示例：

challenge 响应会返回服务端解析后的 `fee_mode`、`service_fee_amount`、
`service_fee_currency`、`chain_fee_payer`、`launch_profile` 和
`initial_buy_quote_raw`，以及 `payment_profile`、`initial_buy_funding_payer`、
`service_fee_payer` 和 `user_signature_required`。前端应使用响应中的最终费用字段
提交申请；`sponsored + platform` 在额度不足或携带创世买入时直接返回明确错误，
不会返回 `chain_fee_payer=issuer` 作为隐式替代。响应中的 `user_id` 是站内数字用户 ID，前端必须原样作为
`issuer_wallet_user_id` 提交。这样签名摘要与最终发行记录保持一致。

```http
POST /api/exchange/account/token-issuances/challenge
Content-Type: application/json

{
  "network": "devnet",
  "token_id": "meme01",
  "name": "Meme One",
  "symbol": "MEME1",
  "decimals": 9,
  "precision": 9,
  "raw_supply": "1000000000000000000",
  "issuer_wallet": "<issuer-solana-public-key>",
  "metadata_uri": "https://<public-host>/api/exchange/public/token-metadata/<64-hex-public-id>",
  "launch_profile": "curve",
  "initial_buy_quote_raw": 2000000
}
```

提交申请示例（其余字段与 standard 完全一致）：

```http
POST /api/exchange/account/token-issuances
Content-Type: application/json

{
  "idempotency_key": "<client-uuid>",
  "network": "devnet",
  "token_id": "meme01",
  "name": "Meme One",
  "symbol": "MEME1",
  "decimals": 9,
  "precision": 9,
  "raw_supply": "1000000000000000000",
  "issuer_wallet": "<issuer-solana-public-key>",
  "metadata_uri": "https://<public-host>/api/exchange/public/token-metadata/<64-hex-public-id>",
  "metadata_expected_sha256": "<sha256>",
  "launch_profile": "curve",
  "initial_buy_quote_raw": 2000000,
  "issuer_wallet_user_id": "<站内数字 member id，即 challenge 原文 JSON 的 user_id 字段>",
  "issuer_wallet_challenge": "<challenge>",
  "issuer_wallet_signature": "<base64-signature>",
  "issuer_wallet_challenge_expires_at": "<expires-at>"
}
```

签名与用户字段的准确语义（与当前服务端实现一致）：

- `issuer_wallet_signature` 是 **Base64** 编码的 Ed25519 签名（解码后必须为 64 字节），
  不是 base58。服务端使用 `Base64.strict_decode64` 解码后验签。
- 签名消息是 challenge 字符串**原文**（服务端返回的 JSON 文本逐字节）；
  客户端不要重新序列化、排序键或做任何规范化后再签名。
- `issuer_wallet_user_id` 是服务端的数字 member id（challenge 原文 JSON 中 `user_id`
  字段的值），不是字母 UID（如 U1234567890），也不是邮箱；与当前登录用户不一致时返回
  `422` 和 `token_issuance.issuer_wallet_ownership.user_mismatch`。

`201` 响应（幂等重试为 `200`）在 standard 响应基础上返回 curve 字段；与 curve
语义相关的字段如下，其余字段同 standard：

```json
{
  "launch_profile": "curve",
  "initial_buy_quote_raw": "2000000",
  "metadata_enabled": true,
  "issuer_allocation": "0",
  "state": "pending"
}
```

审核、服务费、免费额度与幂等规则与 standard 完全一致；`GET /token-issuances` 与
`GET /token-issuances/:id` 返回的每个对象都带 `launch_profile`、
`initial_buy_quote_raw` 和 `issuer_allocation`。

curve 平台代付的执行状态流（生产由 worker 自动推进）：

```text
prepared → mint_submitting → mint_created → metadata_submitting → metadata_created
         → atas_submitting → atas_prepared → curve_submitting → curve_launched
         → finalized → verified
```

与 standard 相比跳过 `allocation_submitting`/`allocated` 和 `authority_submitting`
阶段（即不再执行 `allocate` 和 `transfer-authority` 两个步骤）；`curve_launched`
表示链上 `launch_curve` 交易已 finalize、曲线处于 `Active`。执行过程中同样可能出现
`retryable_error`、`manual_review` 和 `rejected`，处理方式与 standard 一致。

旧版 curve issuer 付费路径跳过独立的 `prepare-atas` 阶段。`launch-curve` 交易首先
幂等创建发行者 ATA，再执行曲线初始化和可选创世买入：

```text
prepared -> mint_submitting -> mint_created
          -> curve_submitting -> curve_launched
          -> finalized -> verified
```

有 Metadata 时旧版流程只在 `create-metadata` 阶段增加一次发行者签名。无 Metadata
时旧版用户签署 `create-mint` 和 `launch-curve` 两笔交易，不再为 `prepare-atas`
单独补签。

生产推荐的 curve issuer 自费路径使用组合 `create-mint`：服务端把 Mint 创建、发行者
ATA、可选 Metadata、CreateCurve 和可选创世买入放入同一笔交易。创世买入直接使用
发行者 Token ATA，并从发行者原生 SOL 余额支付，不创建 WSOL ATA、临时 Token ATA
或额外用户签名。
此时用户只需签署一笔 Solana 交易；`create-mint` 完成后直接进入 `finalized`，随后由
worker 执行双 RPC 终态核验。组合交易受 Solana legacy packet `1232` 字节上限约束；
超限返回 `composite_transaction_too_large`，前端不得继续调起钱包签名。旧发行记录仍按
其已创建的步骤兼容执行，旧的超大待签交易会在下一次执行时自动重建。

参数校验失败返回 `422`，`errors` 数组中的错误消息原文如下：

| 场景 | 错误消息 |
| --- | --- |
| `launch_profile` 不是 `standard`/`curve` | `launch_profile must be standard or curve` |
| curve 用于不支持的链 | `launch profile curve requires a Solana devnet or mainnet network` |
| 新申请使用已关闭的 standard | `standard launch profile is no longer available` |
| standard 传了正的优先买入 | `initial_buy_quote_raw is only valid with the curve launch profile` |
| 优先买入不是非负整数 | `initial_buy_quote_raw must be an unsigned integer` |
| 当前用户不可用 Metadata | `metadata is not enabled for this issuer` |
| 组合发行交易超过 Solana 单笔上限 | `composite_transaction_too_large` |
| 用户签名交易的 blockhash 已失效 | `blockhash_expired` |

#### 官方市场与社区市场目录（市场板块划分规范）

平台在业务与 UI 上严格区分**官方市场**与**社区市场**两个现货板块，并与**联合曲线**发行板块形成三位一体的独立入口：

1. **官方市场板块（Official Markets）**：平台既有主流交易对（如 BTC/USDT、ETH/USDT、SOL/USDT 等）或经官方正式 Listing 流程审核上线的交易对；
2. **社区市场板块（Community Markets）**：由社区用户通过 Solana 个人发币发起、在联合曲线（Bonding Curve）成功募集满 1.0 SOL、完成链上治理迁移，并通过后台资产交接、风控门禁审核后正式启用的现货交易对；
3. **联合曲线板块（Bonding Curve）**：处于公平发射募资阶段的代币（未毕业），交易直接与链上智能合约交互，不走现货订单簿。

常规现货行情接口（如 `GET /api/exchange/public/markets`、`/tickers`）会返回全部已启用的现货交易对。**前端切勿根据市场 ID 命名、币种 symbol 或 quote 币种自行猜测板块归属**，必须通过服务端专用的市场目录接口获取权威分类名单：

```http
GET /api/exchange/public/market-catalog
```

响应示例：

```json
{
  "official_market_ids": ["ethusdt", "solusdt"],
  "community_market_ids": ["emoon2sol", "sfb260sol"]
}
```

##### 前端板块与组件设计规范：

- **现货交易大厅市场选择器（Market Selector / Tabs）**：
  - 现货交易对列表必须提供 **「官方市场 (Official)」** 与 **「社区市场 (Community)」** 两个独立的 Tab 切换；
  - 官方 Tab 列表过滤：`allMarkets.filter(m => official_market_ids.includes(m.id))`；
  - 社区 Tab 列表过滤：`allMarkets.filter(m => community_market_ids.includes(m.id))`。
- **现货交易入口与毕业导流**：
  - 处于联合曲线阶段（未毕业）的代币，只能在「联合曲线」板块交易，不得出现在现货列表中；
  - 已毕业且迁移完成的曲线代币，曲线详情页中必须使用曲线状态接口返回的 `orderbook_market_id` 作为跳转现货的目标交易对 ID；
  - **门禁联动安全要求**：仅当该代币的 `orderbook_market_id` 已经出现在 `GET /api/exchange/public/market-catalog` 的 `community_market_ids` 中时，前端方可显示「前往现货撮合交易」跳转按钮。若未出现（说明尚处于管理端交接、资金对账或风控审核中），前端必须保持显示「等待迁移与现货激活」，禁止盲目跳转。
- **展示安全与兜底**：
  - 目录仅包含平台已最终放行、处于 `enabled` 状态的现货市场。任何未列入目录的市场（包括审核中、未通过门禁或已禁用的市场），前端一律不得在现货交易界面暴露给普通用户。

#### 毕业、迁移与上市场

- 曲线在 `curve_launched` 后即为链上 `Active`，定价由曲线公式决定；毕业条件由
  链上程序固定：曲线实际 quote 储备（累计净流入 SOL）达到 `1000000000` lamports
  （即 1 SOL）即触发毕业（链上状态变为 `GraduationPending`），此时曲线交易暂停，
  不是平台后台判断的结果。
- 每条 curve 发行记录都会保存创建时绑定的 `bonding_curve_program_id`，它是
  Solana Program 的 base58 address。前端不需要自行推导或提交该字段；市场目录只返回
  当前服务端配置 Program ID 的发行记录。迁移前没有该字段的旧记录保持为空，并不会
  混入新 Program 市场。
- 毕业后的一次性迁移（`migrate`）是治理动作：治理账户将曲线 vault 中的 token 与
  SOL 托管原子转入 `GlobalConfig.treasury`，重复执行会被链上拒绝。目前是人工手动私钥签名，非直接后端功能实现
- 迁移完成后，管理端才可以通过
  `POST /api/exchange/admin/token-issuances/:id/register-currency` 和
  `POST /api/exchange/admin/token-issuances/:id/register-market` 把该资产登记为
  disabled Currency / Market。curve 发行还必须满足：mint 与发行步骤证据一致、
  `curve_market_states` 为已 finalized 且未陈旧的 `Migrated`，登记会记录
  `curve_handoff_verified` 审计事件。
- curve 社区市场只能由
  `POST /api/exchange/admin/token-issuances/:id/enable-market` 启用；该接口要求
  已登记的社区市场和 `curve_handoff_verified`。通用 Market 管理接口不得用于启用
  社区市场。
- 毕业、迁移和上述应用层交接门禁都不等于生产资金就绪。库存交接、账务对账、风控审批
  和监控仍需完成；在 Market 为 disabled 时，前端不得展示“可交易”或流动性结论。

##### 毕业后现货交易对（Spot Market）接口规范

一旦市场由管理端启用并进入 `GET /api/exchange/public/market-catalog` 的 `community_market_ids`，前端应引导用户进入**现货订单簿交易**，调用标准的现货交易接口（**注意：现货下单路径为 `/api/exchange/market/orders`，切勿向 `/api/exchange/account/orders` 请求**）：

```http
POST /api/exchange/market/orders
Content-Type: application/json

{
  "market": "tyq1sol",
  "side": "buy",
  "volume": "10.0",
  "price": "0.0020",
  "ord_type": "limit"
}
```

响应示例（`201 Created`）：
```json
{
  "id": 539404,
  "uuid": "470d429b-07c4-42fc-9cd8-389b2d44ae19",
  "side": "buy",
  "ord_type": "limit",
  "price": "0.002",
  "avg_price": "0.0",
  "state": "wait",
  "market": "tyq1sol",
  "origin_volume": "10.0",
  "remaining_volume": "10.0",
  "executed_volume": "0.0",
  "maker_fee": "0.001",
  "taker_fee": "0.002"
}
```

- **现货撤单**：
  ```http
  POST /api/exchange/market/orders/:id/cancel
  ```
- **当前用户订单查询**：
  ```http
  GET /api/exchange/market/orders?market=tyq1sol&state=wait
  ```
- **公共订单簿深度**：
  ```http
  GET /api/exchange/public/markets/tyq1sol/depth
  ```

#### 个人发币 Currency 的充提与归集开关

`register-currency` 创建的 SPL Currency 默认返回以下状态：

```text
deposit_enabled    = false
withdrawal_enabled = false
collection_enabled = true
```

充值和提现目前由管理员直接开关，不增加额外审批步骤。登记后可分别读取或修改
两个用户资金入口：

```http
GET  /api/exchange/admin/token-issuances/:id/currency-funding
POST /api/exchange/admin/token-issuances/:id/currency-funding
```

请求体可以只提交一个字段，也可以同时提交：

```json
{
  "deposit_enabled": true,
  "withdrawal_enabled": true
}
```

响应同时返回 `deposit_enabled`、`withdrawal_enabled` 和
`collection_enabled`。该接口不会修改 `collection_enabled`。Solana 扫链在充值开关
开启且 Currency 关联 deposit 钱包后，会按 `mint_address` 识别 finalized Legacy SPL
转账；入账后的归集还要求 `collection_enabled=true`、hot/warm 钱包已关联、Local
Wallet 归集端点可用，并且 deposit owner 有足够 SOL 支付网络费。Token-2022 不在当前
支持范围。

### 联合曲线行情与交易（Devnet 验收接口）

曲线代币在毕业**之前**的交易通过独立的 `curve` 接口完成：行情公开、交易需登录 +
钱包绑定，买卖由<b>用户自己的 Solana 钱包对平台构造的交易补签</b>，平台只负责构造、
广播与 finalized 验证。所有金额均为 raw 整数字符串（SOL = lamports，token =
`10^decimals` 最小单位）；价格字段配对 `price_scale`（当前固定 `1000000000`，
即价格 = `price_raw / price_scale` SOL）。

交互序列（一键买卖）：

```text
GET  公共行情（markets/market-detail/tickers/k-line/trades，REST 轮询，建议 10s）
POST /api/exchange/account/curve-trades/wallet-challenge   # 首次：绑定钱包（一次性）
GET  /api/exchange/account/curve-markets/:market_id/quote  # 报价预估
POST /api/exchange/account/curve-trades                    # 创建订单，返回待签名交易
     （页面内对交易 message 做 Ed25519 补签，见下）
POST /api/exchange/account/curve-trades/:uuid/submit-signed-transaction
GET  /api/exchange/account/curve-trades/:uuid              # 轮询至终态
```

#### 公开行情（无需登录）

```http
GET /api/exchange/public/curve/markets
GET /api/exchange/public/curve/markets/:market_id
GET /api/exchange/public/curve/markets/:market_id/tickers
GET /api/exchange/public/curve/markets/:market_id/k-line?period=&time_from=&time_to=
GET /api/exchange/public/curve/markets/:market_id/trades?limit=
```

- `GET /curve/markets/:market_id` 返回单币详情聚合快照，适合详情页首次加载：

```json
{
  "market": { "...": "markets 中的单个市场对象" },
  "ticker": {
    "at": 1788264000,
    "last": "210",
    "open": "100",
    "high": "210",
    "low": "100",
    "volume": "20",
    "volume_quote": "3100",
    "market_id": "emoonsol",
    "price_scale": 1000000000
  },
  "k_line": [[1788263940, "210", "210", "210", "210", "10"]],
  "trades": [{
    "t": 1788263940,
    "side": "sell",
    "price_raw": "210",
    "price_scale": 1000000000,
    "quote_amount_raw": "2100",
    "token_amount_raw": "10",
    "signature": "<solana-signature>",
    "slot": 123
  }],
  "data_freshness": {
    "stale": false,
    "tradable": true,
    "observed_slot": 1234,
    "observed_at": "2026-09-01T12:00:00Z",
    "state": "Active"
  }
}
```

详情接口支持 `period`、`time_from`、`time_to` 和 `trades_limit` 参数：

- `period` 为分钟周期，取 `1/5/15/30/60/120/240/360/720/1440/4320/10080`；
- 未传时间范围时返回最近 30 根 K 线，空桶不补点；
- `trades_limit` 默认 50，取值范围 `1..100`，只限制详情中的最近成交列表；
- ticker 和 K 线按请求时间范围读取全部已索引成交，不受最近成交列表的数量限制。

- `markets` 列表来源是链上曲线状态（cron 每 10 秒同步），字段含
  `market_id`（曲线 ID，`<symbol>sol`）、`orderbook_market_id`（订单簿 ID，
  `<token_id>sol`）、`state`（链上状态或 `unknown`）、`stale`、`tradable`、
  `price_raw`/`price_scale`、
  `graduation_progress`（0-1+ 的小数字符串，如 `"0.03465"` 代表 3.465% 毕业进度）、
  `quote_reserve_raw`（当前池内实际沉淀的 quote/SOL 储备 lamports 字符串）、
  `graduation_quote_reserve_raw`（当前链上配置的毕业目标 quote/SOL 储备 lamports 字符串，Devnet 当前为 `1000000000` 即 1.0 SOL）、
  `token_reserve_raw`（当前池内剩余 base token 原始单位字符串）、
  `volume_24h_quote_raw`/`volume_24h_token_raw`、`observed_slot`/`observed_at`。已毕业市场保留在列表中，
  前端应显示「已毕业/迁移中，等待订单簿开放」并关闭交易入口。迁移完成且订单簿启用后，
  必须使用 `orderbook_market_id` 进入现货订单簿，不能由 `market_id` 推导。
- `tradable=true` 的必要条件是 `state=Active` 且状态观测未过期。`stale=true` 时即使
  状态仍显示 Active，也必须关闭报价和下单入口；详情接口的 `market` 和
  `data_freshness` 会同时返回这一判断及 `orderbook_market_id`。
- `tickers` 形状：`{ at, last, open, high, low, volume, volume_quote, market_id,
  price_scale }`，由链上成交聚合；无成交时 `last` 回退为曲线即时价。
- `k-line` 返回 `[[ts, open, high, low, close, volume], ...]`（OHLC 为 raw 价格），
  **空桶不补点**，前端自行补 gap；默认窗口为最近 30 根，需要更长历史必须显式传
  `time_from`/`time_to`（秒级 Unix 时间戳）。`period` 取分钟：
  `1/5/15/30/60/120/240/360/720/1440/4320/10080`。
  > **前端 K 线图表渲染建议（解决“细横线”与无柱状感问题）**：
  > 1. **价格缩放**：OHLC 数值需结合 `tickers` 或市场详情返回的 `price_scale`（例如除以 $10^9$ 或相应精度基数）转换为实际浮点价格；
  > 2. **单笔成交蜡烛优化**：若一个时间桶内仅发生 1 笔买卖，该桶内 `open == high == low == close`，在部分图表库（如 Lightweight Charts / TradingView）中会默认渲染为一条极细的水平线。前端可在渲染前进行平滑优化：将当前桶的 `open` 锚定为上一桶的 `close`（`open = prev_close`），使该桶呈现明显涨跌实体柱状；
  > 3. **空桶向前填充（Forward Fill）**：在无交易的时间区间内，使用上一根有效蜡烛的 `close` 作为当前空桶的 `open = high = low = close`，且 `volume = 0`，以保持 K 线连续且平滑。
- `trades` 为链上成交重建（按 `executed_at` 倒序），字段 `{ t, side, price_raw,
  price_scale, quote_amount_raw, token_amount_raw, signature, slot }`；最近约 13 秒的
  成交可能因 RPC finalized 窗口尚未出现，前端轮询即可补齐。

#### 钱包绑定（一次性）

```http
POST /api/exchange/account/curve-trades/wallet-challenge
{ "wallet": "<solana-pubkey>" }
→ { "challenge": "<JSON 字符串原文>", "wallet": "...", "expires_at": "..." }
```

对 **challenge 原文的 UTF-8 字节**做 Ed25519 签名、base64 编码后再次提交同一接口：

```http
POST /api/exchange/account/curve-trades/wallet-challenge
{ "wallet": "...", "challenge": "<原文，逐字节不变>", "signature": "<base64 64字节签名>" }
→ 200 { "verified": true, "wallet": "...", "member_id": "...", "verified_at": "..." }
```

签名语义与发币 challenge 相同：对服务端返回的 JSON 文本逐字节签名，不要重新序列化。

#### 报价（预估，不保证成交）

```http
GET /api/exchange/account/curve-markets/:market_id/quote?side=buy&amount_raw=5000000&slippage_bps=200
```

响应：`{ estimated: true, side, amount_raw, expected_out_raw, limit_raw, price_raw,
price_scale, spot_price_raw, price_impact_bps, fee_bps, creator_fee_share_bps,
quote_expires_in, observed_slot, tradable }`。`spot_price_raw` 是报价时曲线现货价，
`price_impact_bps` 是按买卖方向计算的预估不利价格冲击（整数 bps），均为报价快照，
不代表 finalized 实际成交。
buy 时 `amount_raw` 为 lamports、`expected_out_raw` 为 token；sell 相反。
`limit_raw` 是滑点保护下限（预估输出 × (1 − slippage)），会作为链上指令的
`min_token_out`/`min_quote_out`。非 Active 市场直接返回 `422
curve_trade.market.not_tradable`。
当服务端启用 `CURVE_TRADE_MAX_PRICE_IMPACT_BPS` 且报价超过该上限时，quote 和创建
订单返回 `curve_trade.price_impact.too_high`；启用门禁但网关未提供合法冲击值时返回
`curve_trade.price_impact.unavailable`。创建订单在 quote/build 前会再次检查最新报价，
因此市场状态变化导致冲击超限时订单会进入 `failed`，不会构造或广播交易。

#### 创建订单与提交签名

```http
POST /api/exchange/account/curve-trades
{
  "market_id": "cacc1sol",
  "side": "buy",
  "amount_raw": "5000000",
  "slippage_bps": 200,
  "user_wallet": "<已绑定钱包>",
  "idempotency_key": "<client-uuid>"
}
→ 201 {
  "uuid": "...", "state": "signature_pending",
  "estimate": { ...报价快照... },
  "transaction": { "transaction": "<base64 部分签名 Solana 交易>", "recent_blockhash": "..." },
  "deadline": 1788022871, ...
}
```

首次创建返回 `201`；相同幂等键且参数一致时复用已有订单，返回 `200`。

订单历史响应包含 `orders`、`page`、`per_page` 和 `has_more`。`has_more=true` 表示仍有
下一页，前端应继续请求递增的 `page`；服务端只返回当前页，不会把其他成员的订单混入结果。

订单创建还受服务端滚动窗口风控限制。成员频控按账号计算；累计限额按买入的
`amount_raw`（SOL lamports）或卖出的 `amount_raw`（token raw）分别计算，并同时按
账号和已绑定钱包计算。窗口内未明确失败的订单都会占用额度，失败订单释放额度；
幂等重放不重复占用。触发限制时不会构造或广播交易，接口返回 `409`，前端应提示稍后
重试，不应自动重广播已有交易。

订单状态机：`created → tx_prepared → signature_pending → submitting → submitted/unknown →
finalized | failed | manual_review`。`manual_review` 是用户可见的隔离状态：unknown 重试
耗尽、提交超时或 finalized 交易事实核验异常都会进入该状态。用户不得重广播原交易；
管理员只能重新观测既有 signature，得到确定链上事实后可转为 `finalized`，或人工结案为
`failed`，不会重新提交该交易。
**外部钱包标准签名指引（以 Phantom / Solflare 等 Web3 Adapter 为例）**：
后端返回的交易为 base64 编码的 wire 格式字节流。为保证账户顺序、消息头（header）及最近 blockhash 绝不发生意外变动，**前端切勿使用 Legacy `Transaction.from(...)` 重新打包编译**（重新编译会导致内部账户重新排序，破坏预留签名槽位导致校验失败）。

前端应直接使用 `@solana/web3.js` 的 `VersionedTransaction` 进行反序列化并调起钱包签名：

```typescript
import { VersionedTransaction } from '@solana/web3.js';

// 1. 将后端返回的 base64 交易还原为二进制 Buffer
const wireBytes = Buffer.from(order.transaction.transaction, 'base64');

// 2. 直接反序列化为 VersionedTransaction（完美保留预留签名槽位与 message 原文字节）
const versionedTx = VersionedTransaction.deserialize(wireBytes);

// 3. 调起标准外部钱包（Phantom、Solflare、OKX 等）进行交易签名
// 钱包会自动向第一个签名者（Fee Payer 用户钱包）填入有效 Ed25519 签名
const signedTx = await wallet.signTransaction(versionedTx);

// 4. 将完成签名的交易序列化为 Base64 字符串
const signedBase64 = Buffer.from(signedTx.serialize()).toString('base64');

// 5. 调用后端接口提交签名
await submitSignedTransaction(order.uuid, signedBase64);
```

> **底层 Wire 格式说明（供自建客户端/测试脚本参考）**：
> 交易的 wire 格式为 `shortvec(签名数) + 签名列表(每项 64 字节) + message`。用户作为 Fee Payer，其签名位为首个 64 字节槽（后端初始填充为全零）。如果是底层私钥签名，只需对 message 字节做 Ed25519 签名后替换该 64 字节全零槽即可。

提交签名接口：

```http
POST /api/exchange/account/curve-trades/:uuid/submit-signed-transaction
{ "signed_transaction": "<base64 完整签名交易>" }
→ 200 { "uuid": "...", "state": "submitted" }
```

```http
GET /api/exchange/account/curve-trades/:uuid
GET /api/exchange/account/curve-trades          # 历史（分页 page/per_page）
```

订单详情和订单历史中的每个订单都返回 `state`、`terminal`、`deadline`、
`submitted_at`、`last_observed_at` 和 `attempts`。`terminal=true` 仅表示订单不再由
用户推进；`manual_review` 仍需管理员处理，不等同于已成功或已失败。尚未提交或从未
观测过的时间字段返回 `null`，不会返回空字符串。

`finalized` 响应中 `estimate`（预估）与 `executed`（链上事实）明确区分：

```json
"executed": { "quote_amount_raw": "5000000", "token_amount_raw": "4906218",
              "signature": "<链上签名>", "finalized_slot": 489991843 }
```

#### 前端实现注意事项

- **blockhash 时效**：创建订单返回的交易内嵌当时链上 blockhash，**必须在约 60 秒内
  完成签名与提交**。服务端在提交前也会检查订单 deadline；已过期时返回
  `curve_trade.signed_transaction.expired`，订单转 `failed`，不会广播交易。
  前端应显示倒计时；失败后引导新建订单（同 idempotency_key 不可重试被拒订单）。
- `quote_expires_in`（30 秒）只是报价有效期，与上述 blockhash 时效是两回事。幂等重放
  遇到已过期订单时会重新 quote/build：未显式传入 `limit_raw` 的订单刷新限价和
  estimate；显式 `limit_raw` 则保持用户指定值，同时重新校验最新价格冲击。
- 金额运算后端一律 raw 字符串，前端展示换算注意精度（token 显示 =
  `raw / 10^decimals`）。
- 验收 demo 是前端团队外的本地验证工具，不属于本仓或生产前端交付；前端实现必须以
  本文 API 契约和正式前端仓代码为准。

#### 曲线交易错误码

| 错误码 | 场景 |
| --- | --- |
| `curve_trade.wallet.invalid` / `curve_trade.user_wallet.invalid` | 钱包地址非法 |
| `curve_trade.wallet.signature_required` | 提交验证缺少签名 |
| `curve_trade.wallet.signature_invalid` / `challenge_invalid` / `challenge_mismatch` / `challenge_expired` | 钱包绑定验证失败 |
| `curve_trade.wallet.not_bound` | 下单钱包未绑定当前账号 |
| `curve_trade.market.not_found` / `curve_market.not_found` | 市场不存在 |
| `curve_trade.market.not_tradable` | 市场非 Active（已毕业/迁移/暂停） |
| `curve_trade.side.invalid` | side 不是 buy/sell |
| `curve_trade.amount_raw.must_be_positive` / `curve_trade.amount_raw.above_limit` | 金额非法或超单笔限额 |
| `curve_trade.limits.member_rate_exceeded` | 成员在滚动窗口内的订单数量达到上限 |
| `curve_trade.limits.member_cumulative_exceeded` | 成员在滚动窗口内的买入或卖出累计量达到上限 |
| `curve_trade.limits.wallet_cumulative_exceeded` | 钱包在滚动窗口内的买入或卖出累计量达到上限 |
| `curve_trade.slippage_bps.invalid` | 滑点不在 0..10000 |
| `curve_trade.price_impact.too_high` | 预估价格冲击超过服务端上限 |
| `curve_trade.price_impact.unavailable` / `curve_trade.price_impact.invalid` | 启用价格冲击门禁时，报价缺失或包含非法冲击值 |
| `curve_trade.market.paused` | 管理员暂停市场 |
| `curve_trade.market.circuit_breaker` | 异常成交达到阈值，市场自动熔断 |
| `curve_trade.protection.unavailable` | 保护状态不可用且启用了 fail-closed |
| `curve_trade.idempotency_key.reused_with_different_params` | 幂等键复用但参数不同 |
| `curve_trade.signed_transaction.invalid` | 签名交易校验失败 |
| `curve_trade.signed_transaction.expired` | 签名交易超过订单 deadline，未广播 |
| `curve_trade.signed_transaction.rejected` | 链上拒绝（含 blockhash 过期） |
| `curve_trade.submit.result_unknown` | 广播结果未知（后台重试预算内） |
| `manual_review` 状态 | 交易已被隔离等待管理员复核；不得由前端重建或重广播 |
| `curve_trade.order.not_found` / `curve_trade.order.not_found_on_gateway` | 订单不存在 |
| `curve_trade.session.unauthenticated` | 未登录 |
| `curve_trade.local_wallet_error` / `curve_trade.local_wallet_unavailable` / `curve_trade.gateway_url_missing` | 链上网关异常（可重试） |
| `curve_market.limit.invalid` / `curve_market.period.invalid` / `curve_market.time_range.invalid` | 公共行情参数非法 |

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
当前部署默认强制校验 OTP：请求体必须同时携带 `otp`（6 位 TOTP 验证码），缺失或错误返回
`422` 和 `account.withdraw.invalid_otp`。收款地址必须属于当前用户且处于启用状态。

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

如果 Currency 已开启充值但没有关联可用的 deposit wallet，当前后端会返回
`422` 和 `account.wallet.not_found`；前端不得使用当前登录用户钱包地址或本地
占位地址替代后端返回值。

提现前先读取当前用户自己的收款地址：

```http
GET /api/exchange/account/beneficiaries?currency=<currency>
```

没有可用收款地址时，可通过后端 beneficiary 流程创建并按需激活：

```http
POST  /api/exchange/account/beneficiaries
PATCH /api/exchange/account/beneficiaries/:id/activate
```

提现接口只接受已激活且属于当前用户的 `beneficiary_id`，不能直接提交钱包地址。

前端必须处理这个中间态（显示生成中并轮询），不能假设 `200` 就一定有地址。
`/api/exchange/account/balances` 的每个币种条目里也内嵌了 `deposit_address`，
拉取余额列表时可以一并拿到地址，不必对每个币种单独请求。

`/api/exchange/account/balances/:currency` 在该用户尚无对应币种账户记录时返回
`404` 和 `record.not_found`——**即使该币种出现在 `/balances` 列表里也一样**。
账户记录是首次入账时才创建的，所以新用户对所有币种都会拿到 `404`。
前端应优先从 `/balances` 列表读取余额，或把这里的 `404` 当作余额为零处理，
不要显示成「币种不存在」。

## 发币接口清单

| 请求方法 | 公共路径 | 权限 |
| --- | --- | --- |
| `GET` | `/api/exchange/account/token-issuances/policy` | 用户 |
| `POST` | `/api/exchange/account/token-issuances/metadata` | 用户 |
| `POST` | `/api/exchange/account/token-issuances/challenge` | 用户（需要 ownership challenge 的路径） |
| `POST` | `/api/exchange/account/token-issuances` | 用户 |
| `GET` | `/api/exchange/account/token-issuances` | 用户 |
| `GET` | `/api/exchange/account/token-issuances/:id` | 用户 |
| `GET` | `/api/exchange/account/token-issuances/:id/pending-transaction` | 用户（issuer 自费待签路径） |
| `POST` | `/api/exchange/account/token-issuances/:id/submit-signed-transaction` | 用户（issuer 自费待签路径） |
| `GET` | `/api/exchange/account/token-issuances/fee-payments/:id` | 用户 |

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
| `GET` | `/api/exchange/public/market-catalog` | 公开（官方/社区市场分区） |
| `GET` | `/api/exchange/public/curve/markets` | 公开（联合曲线行情） |
| `GET` | `/api/exchange/public/curve/markets/:market_id/tickers` | 公开（联合曲线行情） |
| `GET` | `/api/exchange/public/curve/markets/:market_id/k-line` | 公开（联合曲线行情） |
| `GET` | `/api/exchange/public/curve/markets/:market_id/trades` | 公开（联合曲线行情） |
| `GET` | `/api/liquidity/public/markets` | 公开（当前不可用，见「当前不可用的接口」） |

## 联合曲线交易接口清单

| 请求方法 | 公共路径 | 权限 |
| --- | --- | --- |
| `POST` | `/api/exchange/account/curve-trades/wallet-challenge` | 用户 |
| `GET` | `/api/exchange/account/curve-markets/:market_id/quote` | 用户 |
| `POST` | `/api/exchange/account/curve-trades` | 用户 |
| `POST` | `/api/exchange/account/curve-trades/:uuid/submit-signed-transaction` | 用户 |
| `GET` | `/api/exchange/account/curve-trades` | 用户 |
| `GET` | `/api/exchange/account/curve-trades/:uuid` | 用户 |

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
发币平台代付活动和用户额度管理使用
`/api/exchange/admin/token-issuances/sponsorship-policy`、
`/api/exchange/admin/token-issuances/sponsorship-quotas/*`；修改后即时生效，
不需要重启容器。
曲线毕业后的订单簿市场只能通过
`POST /api/exchange/admin/token-issuances/:id/enable-market` 启用；不得调用通用
Market 创建或更新接口绕过交接门禁。曲线人工复核接口位于
`/api/exchange/admin/curve-trades/*`，仅用于已隔离订单的重新观测或失败结案。人工复核
列表支持 `state=manual_review`、`page`、`per_page`（兼容 `limit`）参数，响应为
`{ orders, page, per_page, has_more }`；每条记录保留 `attempts`、`error_code`、
`last_observed_at` 等审计字段，不返回完整用户签名交易。
管理员还可读取 `GET /api/exchange/admin/curve-sync-health` 获取持久化同步健康摘要。
响应包含整体 `status`（`healthy`、`stale` 或 `degraded`）及每个市场的
`sync_status`（`healthy`、`stale`、`error`、`uninitialized`）、`state_age_seconds`、
`observed_slot`、最近同步时间、最近错误和成交回补 checkpoint。
管理员还可读取 `GET /api/exchange/admin/curve-alerts` 获取结构化监控告警报告。报告
覆盖同步失败（`curve_sync_failed`）、状态/成交索引滞后
（`curve_state_index_lag`）、同步未初始化（`curve_sync_uninitialized`）、网关耗时
（`curve_rpc_latency_high`）、人工复核积压（`curve_manual_review_pending`）和储备
异常（`curve_reserve_anomaly`）。响应包含整体 `status`（`healthy`、`degraded`、
`critical`）、`alerts`、按级别和代码汇总的 `summary`，以及每个市场的
`rpc_latency_ms`、`manual_review_count`。告警阈值由
`CURVE_MONITOR_RPC_LATENCY_WARN_MS` 和 `CURVE_MONITOR_MANUAL_REVIEW_WARN_COUNT`
配置。
Curve 交易保护状态独立于同步健康。管理员可通过以下接口暂停、恢复或读取单个市场的
保护状态：

| 请求方法 | 路径 | 说明 |
| --- | --- | --- |
| `POST` | `/api/exchange/admin/curve-markets/:mint/pause` | 提供 `reason`，暂停新报价和新订单 |
| `POST` | `/api/exchange/admin/curve-markets/:mint/resume` | 恢复市场并清除自动熔断状态 |
| `GET` | `/api/exchange/admin/curve-markets/:mint/protection` | 读取暂停、异常计数和熔断截止时间 |

启用 `CURVE_TRADE_PROTECTION_ENABLED=true` 后，保护状态不存在或存储不可用时默认
fail-closed，返回 `curve_trade.protection.unavailable`；人工暂停返回
`curve_trade.market.paused`，自动异常成交熔断返回
`curve_trade.market.circuit_breaker`。报价和限额告警分别由
`CURVE_TRADE_PRICE_IMPACT_ALERT_BPS`、`CURVE_TRADE_LIMIT_ALERT_RATIO_BPS` 控制；
熔断窗口、异常成交阈值、异常次数和冷却时间由 `CURVE_TRADE_BREAKER_*` 配置。
社区市场 custody/账务接口已提供后端能力，但默认仍保持 fail-closed：

- `GET /api/exchange/admin/community-market-custody/status`：返回
  `enabled`、`apply_enabled`、`ready` 和 fail-closed `reasons`；
- `GET /api/exchange/admin/community-market-custody/inventory`：读取社区市场双边库存
  观测记录；
- `POST /api/exchange/admin/community-market-custody/inventory/sync`：使用 finalized
  Solana RPC 汇总 treasury/hot wallet 的原生 SOL 或 SPL 余额，写入 inventory 的
  observed 字段、slot 和 observation evidence；该接口只读链上状态；
- `POST /api/exchange/admin/community-market-custody/accounts/verify`：使用 finalized
  RPC 验证 treasury/hot wallet 的原生 SOL 或 SPL 账户是否存在、owner、mint 和最低
  余额，并写入 `treasury_accounts` 观测记录；
- `GET /api/exchange/admin/community-market-custody/reconciliation-runs` 及
  `/:uuid`：读取可重放 ledger reconciliation 报告和 evidence items；
- `POST /api/exchange/admin/community-market-custody/reconciliation-runs`：仅在完整
  custody readiness 通过后创建 `pending` 对账任务；
- `POST /api/exchange/admin/community-market-custody/reconciliation-runs/:uuid/reconcile`：
  使用已同步到 `community_market_inventories` 的 token/quote 观测值生成
  `ledger_reconciliation_items`，以 ledger asset snapshot 作为 expected（未配置
  ledger 时回退到 inventory expected），并将 run 标记为 `healthy` 或 `degraded`。
  同时要求 ledger asset/liability 平衡。对账 item 按 `network + mint` 聚合：
  多个市场共用的 token 或 quote 资产只生成一个 item，expected/observed raw 余额
  先跨市场求和；同一资产的 ledger snapshot 只读取一次。聚合 item 的
  `inventory_id` 为 `null`，具体 inventory 和 market 来源保存在 evidence 的
  `inventory_ids`、`markets` 字段中。该接口只记录 expected/observed/delta 和
  evidence，不写 ledger、不广播链上交易、不改变市场状态；
- `POST /api/exchange/admin/community-market-custody/transfers`：创建待审批的 treasury
  custody 转账请求。原生 SOL 使用 `asset=sol`、空 `mint` 和钱包地址作为
  `source_address`/`destination_address`，固定 network、source、destination、amount
  并记录 payload digest。
- `POST /api/exchange/admin/community-market-custody/transfers/:uuid/approve`：记录一名
  审批人；请求人不能审批，至少两名不同操作人后状态才变为 `approved`。
- `POST /api/exchange/admin/community-market-custody/transfers/:uuid/finalize`：在
  Squads/外部执行完成后提交 signature 和 slot；服务端会读取 finalized RPC，验证交易
  成功、source/destination、mint 和 amount 后才标记 finalized，不负责广播或替代多签执行。
- `POST /api/exchange/admin/community-market-custody/transfers/:uuid/settle`：仅允许已
  finalized 且通过链上语义验证的转账进入注入的内部 ledger；使用带网络 namespace 的
  幂等 reference。
- ledger adapter 同时提供只读 snapshot 能力，按内部账本 `assets/liabilities` 的
  `credit - debit` 聚合为 raw units；该能力只用于对账查询，不会创建或修改 ledger
  operation。
- `POST /api/exchange/admin/community-market-custody/transfers/settle-finalized`：重试
  已 finalized 但尚未 settlement 的转账；未配置 ledger 时 fail-closed。
启用必须按网络 profile 显式设置开关和配置。测试网环境至少包括独立的 RPC、program ID、
treasury/hot wallet、账本命名空间与托管金库配置；主网环境使用对应生产隔离配置。Devnet 不继承主网配置，
两者地址、密钥、账本和多签/金库身份必须严格隔离。缺少任何条件时
保持 `disabled/fail-closed`，不能作为社区市场启用依据。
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
