---
name: premium-ui
description: demo-exchange Premium 视觉语言——Surface 层级、Depth、Lighting、Border、Shadow、Texture、Spacing、Typography 细节与高级感规则。Use when styling surfaces, panels, modals, or when judging visual polish/refinement of any component.
---

# premium-ui — Premium Visual Language

核心原则：**高级感来自细节，而不是特效数量。**

## Surface 体系（四层）

| Token | 值 | 用途 |
|---|---|---|
| `--color-bg` | #0a0d12 | 页面底 |
| `--color-surface` | #10151d | 面板/卡片 |
| `--color-surface-raised` | #171e28 | dropdown/popover/toast |
| `--color-surface-modal` | #151b26 | modal/drawer |
| `--color-surface-hover/-active` | rgba(255,255,255,.045/.07) | interactive wash |

- 深度靠「背景变亮 + 阴影加深」双通道表达，禁止只加阴影。
- Panel 顶部内侧 1px 高光：`box-shadow: inset 0 1px 0 var(--border-highlight)`（rgba(255,255,255,.04)）。
- 相邻面板用 1px 共享边线（gap:1px 网格）替代浮动卡片阵列。

## 光照 / 背景

- body：中性冷色 ambient radial（≤5% alpha）+ 极轻 noise（opacity ≤1.5%），已内置于 global.css，页面不得再叠背景特效。
- Ambient brand glow 仅允许出现在 Homepage Hero 与 Chart 区后方。
- Glassmorphism 仅限 Modal/Overlay/Floating Nav；全站禁用 backdrop-blur 面板。

## Border / Radius

- border default #1d2530 / strong #2b3542；hover 用 strong，focus 用 brand ring。
- Radius scale：chip 3 / control 5 / field·button 6 / panel 8 / modal 12。禁止 >12 的圆角。
- 分隔优先用 divider（1px border）而不是嵌套卡片。

## Shadow

```css
--shadow-1: 下拉/hover 浮起
--shadow-2: popover/toast
--shadow-3: modal/drawer
--focus-ring: 键盘焦点（brand 色 2px）
```
阴影颜色纯黑低透明度；禁止彩色 glow shadow（Brand/Active/Real-time 语义场景除外，且 ≤8% alpha）。

## Typography 细节

- 中文回退 PingFang SC/Microsoft YaHei；中英混排行高取 1.55。
- Label 一律 11px muted + letter-spacing .02em 大写（英文）/常规（中文）。
- 金融数字 mono+tabular；非数字 UI 文本一律 Inter Variable。

## Spacing / 密度

- 4px 基准 `--space-*`；面板内边距统一：紧凑 12px / 标准 16px / 宽松 20-24px。
- 同一列表行高必须一致；图标与文字 gap 统一 6-8px。

## 禁止清单

紫色渐变、每卡 glow、全站 glass、hover scale、>12px 圆角、彩色大阴影、装饰性粒子/网格噪点放大可见、无意义渐变按钮。
