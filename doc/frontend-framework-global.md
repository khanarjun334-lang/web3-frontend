# Demo Exchange 前端大框架 — 对标 Binance / OKX 全球站

> 目标：可运营的第三方全球交易所前端。当前 `feat/premium-images@e2e2b09` 已通“首页-行情-现货-资产-委托”主链路，本档为**全量版图**，含本次 Mock 补齐与远期 Backlog。先定大框架，再拆细节执行。

**图例**：`✅ 已通` `🟡 Mock/半通` `⬜ 待建` `— 本次不做（记录）`

---

## 1. 交易终端 Trading

| 模块 | 现状 | 本次 | Backlog |
|---|---|---|---|
| 现货 Spot `trade/spot[spot].vue` K线/盘口/委托 | ✅ | 样式收口 | — |
| 高级订单 `stop-limit / post-only / IOC/FOK / trailing / OCO` | ⬜ | 🟡 Mock 表单+校验 | 真撮合 |
| 杠杆 Margin `trade/margin` | 🟡 Mock `mockLeverage` | 🟡 倍数/风险率/借还 Mock | 清算引擎 |
| 永续 Perpetual `trade/futures` `FundingRate` | 🟡 结构在 | 🟡 逐全仓/杠杆/爆仓价 Mock | 资金费率/标记价真源 |
| 期权 Options | ⬜ | — | — Backlog 期权链 |
| 跟单 Copy Trading | ⬜ | — | — Backlog |
| 策略 Strategy `trade/strategy.vue` | 🟡 占位 | 🟡 网格/DCA Mock 表单 | 回测/实盘 |
| 图表 Chart `KlineChart.vue` 指标/画线/深度图 | 🟡 蜡烛+MA | 🟡 补 RSI/BOLL 开关 Mock | TradingView 深度 |

---

## 2. 行情与市场 Market

| 市场列表 `markets.vue` / 搜索/收藏 `useFavorites` | ✅ | — | 自选分组/拖拽 |
| Ticker 带 `global.tickers` WS + 轮询 | ✅ | — | — |
| 深度可视化/累计/精度 `useOrderBook` | 🟡 同价位未聚合 | 🟡 聚合修复 | — |
| 榜单/涨跌/成交额/换手 | 🟡 硬编码 | 🟡 Mock 订阅 | — |

---

## 3. 账户与安全 Account & Security

| 认证 `auth/login|register|forgot` OTP | ✅ | — | 邮箱激活引导优化 |
| KYC `kyc.vue` 3步+证件 `resource/documents` | ⬜ | 🟡 全 Mock 流程 | 真审核 |
| 安全中心 `security.vue` 2FA/防钓鱼/设备/IP | ⬜ | 🟡 2FA QR Mock + 设备列表 Mock | 真 2FA/邮件 |
| API Keys 独立页 `api-keys.vue` 权限/白名单IP | 🟡 嵌在 `profile` | 🟡 独立页 Mock | 权限粒度 |
| 会话/活动 `profile/activity` | ✅ | — | — |

---

## 4. 资金 Wallet

| 资产总览 `assets.vue` 估值/分布 | ✅ | 修复 `Math.round` | — |
| 充值 `deposit_address` `pending` 轮询/二维码 | 🟡 无轮询 | 🟡 Mock 轮询动效 | 多网络 TRC20/ERC20 |
| 提现 `beneficiaries` 地址簿/白名单/备注 | 🟡 无 PIN 框 | 🟡 Mock 表单 | memo/链上校验 |
| 流水 `deposits/withdraws/transactions` | ✅ | — | 导出 CSV |
| 划转 Transfer 现货↔合约 | ⬜ | — | — Backlog |

---

## 5. 订单与历史 Orders

| 当前/历史/成交 `orders.vue` `OrderHistory` | ✅ | — | 条件单历史 |
| 导出/筛选/按交易对/时间 | ⬜ | — | — Backlog |
| Mock 假成交 `trading.ts:72 fee 0.1%` | 🟡 写死 | 🟡 置 `undefined` 等回拉 | — |

---

## 6. 理财与金融 Finance

| 总览 `finance.vue` | 🟡 Mock | 🟡 矢量卡片已接入 | — |
| 活期/定期 `earn/loans` | 🟡 Mock | 🟡 Mock 申赎动效 | 真年化 |
| 双币 `dual` | 🟡 Mock | 🟡 挂钩价联动 Mock | — |
| 其余 `staking/Launchpad` | ⬜ | — | — Backlog |

---

## 7. 买币与兑换 Buy / Swap / P2P

| 快捷买币 `buy.vue` 法币通道 | 🟡 静态 USD | 🟡 Mock 法币选币 | 真支付 |
| 闪兑 `swap.vue` | 🟡 `mockRates` | 🟡 Mock 费率 | 真报价 |
| C2C/P2P | ⬜ | — | — Backlog |

---

## 8. 内容与支持 Content & Support

| 公告 `announcements.vue` 分类/搜索 | ⬜ 占位 | 🟡 Mock 列表 | CMS `business/customization` |
| 帮助 `help.vue` 知识库 | ⬜ | 🟡 Mock 搜索 | 工单 Ticket |
| API 文档 `docs/api.vue` | 🟡 静态 | — | 试调 |
| 博客/活动页 | ⬜ | — | — Backlog CMS |

---

## 9. 增长与运营 Growth

| 邀请 `referral.vue` 邀请码/返佣 | ⬜ | — | — Backlog |
| VIP/费率 `fees.vue` 阶梯 | ⬜ | 🟡 Mock 表 | — |
| 活动/空投 Campaign | ⬜ | — | — Backlog |
| 优惠券/体验金 | ⬜ | — | — |

---

## 10. 合规与法务 Compliance

| 条款 `terms` / 隐私 `privacy` / Cookie | ⬜ | 🟡 静态页 + `CookieBanner.vue` | GDPR 同意管理 |
| 风险披露/免责 | ⬜ | — | — |
| 地区屏蔽/可访问性声明 | ⬜ | — | — |

---

## 11. 全球化与无障碍 Global

| i18n `zh/en 23KB` | 🟡 2语种 | 🟡 补 `es/ja/ko/ru/tr` 键 | 40+ 语种 |
| 本地化 `useGeoLocale` 1.5s | ✅ | — | — |
| 无障碍 `AppInput focus-ring` / `AppHeader` Trap | 🟡 部分 | 🟡 补 `aria` | 全量 a11y |
| SEO `sitemap/sitemap.xml` `structuredData` | ⬜ | — | SSR/SSG 预渲染 |

---

## 12. 工程与性能 Engineering

| 构建 `nuxt generate + nginx` `Dockerfile` | ✅ | — | 多环境/灰度 |
| 监控 `Sentry / LogRocket` `CSP` | ⬜ | — | — Backlog |
| 测试 `vitest 44` `e2e smoke` | 🟡 薄 | 🟡 补交易链路 | 视觉回归 |
| 性能 `da0a603` 批优化 | 🟡 | 🟡 K线增量/盘口聚合 | CDN/缓存 |

---

## 本次执行边界（Mock 补齐）

**做**：P1 安全三件套 + P2 交易高级表单 + P3 理财去味 + P4 费率/条款/帮助 Mock 壳。数据全走 `app/mocks/*`，样式按 `global.css` Token。

**记但不做**：期权/跟单/P2P/CMS/真 KYC 审核/真支付/40+语种/SEO 预渲染/Sentry —— 上表 `— Backlog` 列已归档，待后端 `business/liquidity` 就绪再切真。

下一步：你确认此版图后，我按 P1→P4 逐段出**细节执行清单**（组件/接口签名/Mock 结构/工时）供你排期。
