---
name: visual-qa
description: demo-exchange 视觉质量验收流程——Playwright 截图、Typography/Color/Spacing/Responsive/Motion/A11y Review、AI Slop Detection。Use after completing any page or component UI change to verify visual quality before reporting done.
---

# visual-qa — Visual Review

触发时机：每个主要页面/模块改造完成后，交付前必须执行。

## 截图流程

```powershell
# 1. 启动 dev（后台）
npx nuxt dev --port 5173
# 2. Playwright 截图（项目已含 @playwright/test）
npx playwright screenshot --viewport-size=1440,900  http://localhost:5173/               out/home-desktop.png
npx playwright screenshot --viewport-size=1280,800  http://localhost:5173/trade/spot/BTCUSDT  out/trade-laptop.png
npx playwright screenshot --viewport-size=390,844   http://localhost:5173/trade/futures/BTCUSDT out/futures-mobile.png
# 3. i18n 双语各截一遍（/en/... 前缀）
```

输出目录用 ASCII 路径（如 `D:\Temp\User\opencode\shots`），规避中文路径问题。
截图后用 Read 工具查看图片逐项核对。

## Checklist

### Typography
- [ ] 字号符合 scale，无孤立值
- [ ] 数字 mono + tabular-nums，列宽稳定
- [ ] 行高层级清晰，label/value 主次分明

### Layout
- [ ] 对齐成线（左缘/右缘/基线）
- [ ] spacing 来自 scale
- [ ] 密度合理：终端紧凑、营销页呼吸

### Color
- [ ] Brand ≠ Positive（买按钮不是品牌绿松色）
- [ ] positive/negative/warning/info 无挪用
- [ ] muted 文字对比度达标

### Responsive
- [ ] 1440 / 1280 / 1024 / 768 / 390 五档截图
- [ ] 移动端是重排的 IA，不是压缩的桌面版

### Motion
- [ ] 每个动画能回答"它表达了什么状态"
- [ ] reduced-motion 模拟下可用（Playwright: `page.emulateMedia({ reducedMotion: 'reduce' })`）
- [ ] 高频数据区无 layout 动画

### A11y
- [ ] 键盘可达：Tab 顺序、focus-visible 可见
- [ ] modal 有 role=dialog + Esc + 焦点管理
- [ ] toast 有 aria-live

## AI Slop Detection（最终拷问）

逐页回答：**如果这是商业产品，哪些细节会暴露它是 AI 生成的？**

常见暴露点：
- 紫色渐变 / Inter + 紫 / 大圆角大卡片阵
- 所有元素同时 fade-in / hover 就 scale
- emoji 图标 / 中英文宽度失衡导致换行溢出
- 假数据占位符出现在正式界面
- 图标风格混杂、间距不成体系

发现任何一条 → 当场修正后再报告完成。
