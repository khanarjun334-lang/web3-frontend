---
name: frontend-design
description: demo-exchange 页面级设计规范——Layout、Composition、Typography、Visual Hierarchy、Color、Spacing、Responsive。Use when designing or restructuring any page/layout/component composition in this Nuxt 4 + Vue 3 project, or when judging whether a design looks like an AI template (AI Slop).
---

# frontend-design — 页面构成与视觉层级

技术栈约束：Nuxt 4 + Vue 3 + TypeScript + scoped CSS + CSS Variables（`app/assets/styles/global.css`）。
禁止建议 React/Tailwind/shadcn 类方案。

## 核心原则

1. 页面必须有唯一的主视觉焦点（Trading 页 = 图表；Homepage = Hero）。
2. 层级用 Typography / Spacing / Surface 三者表达，不靠加边框和卡片堆叠。
3. 高密度 ≠ 拥挤：用分隔线（divider）与对齐建立节奏，而不是给每块内容套 Card。
4. 不生成模板化 AI UI：紫色渐变、Bento 卡阵、全屏 glass、hover-scale 全站禁用。

## 布局系统

- 全局壳：default（Header+Footer）/ trading（Header+满高终端）/ auth（居中卡）。
- Trading Terminal 网格优先级：Chart > Trading Workflow > Market Data > Secondary Data。
- OrderBook 与 RecentTrades 在桌面端保持上下同时可见，不合并为 Tab。
- 断点基准：1280（三栏→两栏）/ 1024（收窄侧栏）/ 768（平板）/ 480（手机）。
- 移动端必须重排信息层级（顺序、抽屉、底部操作），不允许仅靠 `display:none` 隐藏桌面内容。

## Typography

使用 global.css 的 scale：`--text-display/h1/h2/h3/body/sm/caption/label`。
- 所有金融数字（价格/数量/量/PNL/百分比/余额）用 `var(--font-mono)` + `.font-num`（tabular-nums）。
- 数字层级靠颜色深浅（primary/secondary/muted），不靠字号跳跃。
- 中文回退系统字体；不要引入中文 webfont。

## Color

- Brand(#17d4a2) 与 Positive(#21c78a)/Negative(#f0525f) 严格分离：
  Brand 只用于 Focus/Active/Link/Primary CTA；涨跌/买卖只用 positive/negative。
- Warning #e8b64c、Info #58a6ff 有独立语义，不得挪用。
- 文字三级色 primary/secondary/muted 对应 token，不得自造灰色。

## Spacing

- 4px 基准：`--space-1..12`（4/8/12/16/20/24/32/48）。
- 出现非 scale 值（13/17/19/23px 等）必须有明确设计理由。

## AI Slop 自检清单

- [ ] 是否存在无信息量的装饰元素？（有则删）
- [ ] 是否所有卡片同权重平铺？（应分主次）
- [ ] 是否 hover 就 scale/glow？（删除无状态意义的动效）
- [ ] 是否 emoji/字符当图标？（统一 lucide-vue-next）
- [ ] 中英文案长度是否都成立？（检查按钮/Tab/Table 宽度）
- [ ] reduced-motion 下是否仍然可用？
