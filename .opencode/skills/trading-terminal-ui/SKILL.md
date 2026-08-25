---
name: trading-terminal-ui
description: demo-exchange 专业交易终端 UI 规范——Trading Layout、Chart、Order Book、Recent Trades、Trade Panel、Position、PNL、Funding Rate、实时数据动效、高信息密度排版。Use when building or reviewing any trading page component (orderbook, trades, order form, positions, chart, market header).
---

# trading-terminal-ui — Trading Terminal Standards

目标：专业 Trading Terminal（Bloomberg/Binance 级密度），不是普通 Dashboard。

## 信息优先级

Chart > Trading Workflow（下单）> Market Data（盘口/成交）> Secondary（历史/持仓）。

## 布局

- Desktop 三栏：Chart（弹性主体，无边框包裹感）/ OrderBook+RecentTrades 纵排 / TradePanel。
- 底部带：Positions（合约）→ Orders/History。
- OrderBook 与 RecentTrades 保持同时可见，Header/Tabs/Typography/Spacing 与全站统一即可，不合并结构。
- 断点降级：1280 双栏（book 横排在下）；768 以下单列重排：MarketHeader → Chart → TradePanel → OrderBook → Trades → Positions → History（移动端下单优先于盘口）。

## 数字规范（强制）

- 价格/数量/金额/PNL/百分比/杠杆/余额：`var(--font-mono)` + `.font-num`（tabular-nums）。
- 价格主数字拆分渲染：整数部分 text-primary，小数部分 text-secondary。
- PNL 恒带符号（+/-），正 positive 负 negative；0 用中性色。
- 时间戳用 muted 小一号。

## Order Book

- 行高三档自适应容器（26/22/20px），三列 grid：price 左对齐、amount/total 右对齐 mono。
- depth bar 从右向左，soft 色填充（positive/negative @14% opacity），宽度变化加 120ms linear 过渡。
- 中间价区：最新价大号 mono + flash；合约追加标记价小行。
- 点击行 → 填充 TradePanel 价格并切方向（现有行为保留）。
- 精度/视图/模式三种 toggle 样式必须一致（AppToggle 规格）。

## Recent Trades

- 新行 TransitionGroup 流入（见 motion-ui），行 hover 提亮。
- buy/sell 只染 price 列 + side 文字，amount/time 保持中性。

## Trade Panel

- Buy/Sell 分段控件置顶，选中即整块染色（顶边 2px + 文字 + soft 背景）。
- 字段顺序固定：类型 tab → 可用余额 → 价格 → 数量 → 百分比快捷 → 总计/保证金 → 错误 → Submit。
- Submit 按钮全态：default/hover/active/loading(spinner)/disabled/success(✓ 800ms)/error(表单错误行)。
- 数量↔保证金联动数字更新时 flash 一次。
- 合约：杠杆 preset 组 + 当前杠杆徽标；逐仓/全仓 segmented control；开平仓模式切换时表单字段平滑过渡（高度动画 ≤240ms）。

## Position / Orders 表格

- 12 列以内；品种+方向列吸附左侧，动作列吸附右侧，中间数字右对齐。
- 关键风险数字（强平价）warning 色；PNL/ROE 正负着色 + flash。
- 行 hover surface-hover；取消/平仓 ghost button，hover 才显 danger。
- 空态：lucide 图标 + 一句说明 + 引导链接（去交易）。

## Market Header

- 结构：交易对 + 类型徽章 | 大价（flash）+ 24h 徽章 | 统计组（label 上 value 下，分隔线排列）。
- 合约追加 Funding rate + 倒计时（scaleX 进度条，临近结算转 warning）。

## Chart

- lightweight-charts 配置全部走 token：`--chart-grid/crosshair/scale-border`、up/down 用 positive/negative。
- 头部：interval 组（选中态=active pill）+ OHLC legend（crosshair 联动）。
- loading 用局部 shimmer，禁止整面遮罩闪烁；空态文案居中。
- 图表容器不加 border/card 包裹，直接融入 surface。

## 性能红线

- 盘口每 tick 全量刷新属预期：行 DOM 复用（index key）、无 per-row watcher。
- flash 通过 class 切换实现，避免为每行动一个 motion-v 实例。
- 倒计时 setInterval 1s 全局一份，不在多组件重复起 timer。
