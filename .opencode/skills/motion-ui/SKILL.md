---
name: motion-ui
description: demo-exchange 动效系统——Motion Tokens、Data Motion（价格/盘口/PNL flash）、Micro Interaction、Modal/Drawer/Tabs/Page Transition、性能约束与 prefers-reduced-motion。Use when adding or reviewing any animation, transition, hover effect or real-time data highlight.
---

# motion-ui — Motion System

核心原则：**Motion should communicate state. Nothing should move without a reason.**

## Tokens

```css
--motion-fast: 120ms;   /* 微反馈：hover/press/flash */
--motion-base: 220ms;   /* 标准：dropdown/tab/modal 进出 */
--motion-slow: 360ms;   /* 强调：drawer/page 大位移 */
--ease-standard: cubic-bezier(0.2, 0, 0, 1);   /* 默认 */
--ease-exit: cubic-bezier(0.16, 1, 0.3, 1);    /* 减速出场 */
```

普通 UI 动画总时长 ≤500ms。弹簧曲线交给 motion-v（modal/drawer/tabs/layout），CSS 不手写 spring。

## 分工

| 技术 | 负责 |
|---|---|
| CSS class toggle + transition | Price/PNL/OrderBook flash、hover、focus、按钮状态、depth bar |
| Vue `<TransitionGroup>` | RecentTrades 新行流入、列表增删 |
| motion-v (`<AnimatePresence>`, `<motion.*>`) | Modal、Drawer、Dropdown、Tabs 指示条、Page/Layout transition |
| IntersectionObserver + CSS | Homepage 入场 stagger |

**禁止**：对高频实时数据（tick/push）使用 motion-v enter/leave/layout 动画——那会每秒重建动画实例。

## Data Motion 模式

### Price Flash（最新价/盘口中间价/大价）
```
数值变化 → 加 .flash-up/.flash-down → background/color 过渡 120ms → 移除
```
- 只动 color/background（cheap paint）；禁 scale/bounce/translate。
- 同值刷新不触发。

### OrderBook
- 行内容变化：subtle row flash（soft 色 8%→0）
- depth bar：`transition: width var(--motion-fast) linear`
- 禁止行位移/scale/glow——影响实时阅读。

### RecentTrades
新成交：`TransitionGroup` enter = `opacity 0→1 + translateY(-6px→0)`，220ms ease-standard；首行配一次 soft flash。

### PNL
变化时 color transition 120ms + 数字高亮一次；不得持续闪烁。

### Funding Countdown
进度条用 `transform: scaleX()`（合成层），最后 30 分钟切 warning 色。

## Micro Interaction

- 按钮：hover 提亮（surface-active）、active 内压（brightness .92）、loading 换 spinner 并保持宽度、success 短暂 ✓ 后回位。
- Tabs：指示条滑动（motion-v layout 或 transform），内容切换 fade+4px 上移。
- 所有交互元素必须有 `:focus-visible` 态（全局已有 ring）。

## 性能红线

- 只动画 `transform / opacity / background-color / color / box-shadow(inset)`。
- 禁止动画 width/height/top/left 参与高频路径。
- OrderBook/RecentTrades/Chart 容器上禁止 backdrop-filter。
- 动画元素加 `will-change` 仅限长时间运行的（marquee/countdown bar），用完移除。

## prefers-reduced-motion

全局 CSS 已有兜底（所有 animation/transition 归零）。补充规则：
- marquee、stagger、parallax 必须检测 `matchMedia('(prefers-reduced-motion: reduce)')` 直接不启动。
- reduced-motion 下保留 opacity 过渡与即时状态切换，保证信息仍可达。
