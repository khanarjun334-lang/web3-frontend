# Demo Exchange AI 生图提示词库 — 直接复制到 Midjourney / Flux / SDXL / 即梦 / 可灵

> 目标：替换所有“emoji/星星廉价感”，对齐 Binance/OKX/Coinbase 机构级暗色终端。已按现有 Design Token 收敛：`#050505` 背景、`#0E0E10` 卡片、`#17d4a2` 品牌点缀。生成后按“落地路径”放到 `public/`，我直接引用。

**生成设置全局约束（所有提示词通用）**
- 风格：`Dark Premium FinTech, institutional, minimal, geometric, no emoji, no cartoon, no 3D render`
- 负面：`no star, no emoji, no gradient rainbow, no glossy, no cartoon, no text, no letters, no watermark`
- 输出：`SVG 优先给 Logo，位图用 PNG/WebP，背景用 2048+，纹理可平铺`

---

## 1. Logo 母体 — 生成后导出全套 favicon

**落地路径**
- `public/logo.svg` (母体) → `app/components/common/LogoMark.vue` 内联
- `public/favicon.svg` / `public/favicon.ico` (16/32) / `public/apple-touch-icon.png` (180) / `public/og-logo.png` (1200x630)

**MJ/Flux 提示词 (英文直接贴)**
```
minimal geometric logo mark for a crypto exchange named Demo Exchange, letter D+E abstract monogram, two interlocking chamfered rectangles with 12 degree diagonal cut and negative space, 24px grid construction, sharp corners 2px radius, solid flat, black background, single color white mark, institutional fintech, Apple + OKX level restraint, vector, --ar 1:1 --style raw --no star emoji text gradient
```

**SDXL/即梦 提示词**
```
极简几何交易所标志，D+E 字母抽象组合，两块斜切矩形交错，12度对角切口，负空间，24px网格构造，直角微圆2px，扁平单色，黑色背景白色图形，机构级金融科技，克制高级，矢量
```

**二次变体（挑一）**
```
variant B: single bold block with off-center square notch, 70% fill, 30% negative space, brutalist, minimal
variant C: three horizontal bars with middle bar offset 40%, like orderbook depth, ultra minimal, no icon
```

**生成后自检**：缩到 16px 仍清晰可辨；黑白反色都成立；不像星星/emoji。

---

## 2. Favicon / App Icon — 由 Logo 母体裁切

**不用单独生图，直接用 Logo 母体居中裁 1:1**
- 画布 1024x1024，mark 占 62% 居中，背景 `#050505` 圆角 220 (≈ 21%)
- 导出：`favicon.svg` 保留矢量；`favicon.ico` 含 16/32；`apple-touch-icon.png` 1024 去圆角由 iOS 自动

**如需 AI 重绘 favicon 专用**
```
app icon, same geometric mark as before, centered, 62% scale, dark #050505 rounded square background radius 21%, single white mark, flat, no shadow, no gradient, 1024x1024 --no text star emoji
```

---

## 3. Hero 背景墙 — 首页首屏 `hero-grid` 替换

**当前**：`linear-gradient(rgba(255,255,255,0.025) 1px)` 32px 网格，`mask radial 800x400`，已够但太平。
**落地**：`public/images/hero-grid.webp` (2048x1200) + `public/images/hero-glow.webp` (1600x900, 叠加)

**提示词 A — 网格底纹（平铺）**
```
dark premium terminal grid texture, ultra subtle, 32px grid, hairline 1px at 2.5% white opacity, void black #050505 base, faint vignette, no color, seamless tileable, top-down, flat --ar 4:3 --tile
```

**提示词 B — 顶部光晕（叠加层，柔光）**
```
abstract institutional glow, two large soft radial gradients, top 20% -10% white 3.5% opacity, top 90% 0% white 2% opacity, void black, ultra subtle, no color, no shapes, grain 1.2% --ar 16:9
```

**CSS 用法**：`hero-grid` 保留，叠加 `hero-glow` 为 `::before`，`mix-blend-mode: screen 40%`。

---

## 4. 交易终端紋理 — `TradingTerminal` 背景

**落地**：`public/images/terminal-grain.webp` (160x160 平铺, 12KB)

```
fractal noise grain texture, baseFrequency 0.9, 1.2% opacity white on #050505, 160x160 seamless, subtle, film grain, --tile --ar 1:1
```
**已在 `global.css:186` 内联 SVG noise，如需位图替换直接贴此提示词生成后替换。**

---

## 5. 首页各 Section 背景 — product / showcase / trust / app

**product-section** `public/images/product-mesh.webp` (1920x1080)
```
dark fintech mesh, barely visible, 1px hairline diagonal 8% white, 120px spacing, void black #050505, institutional, minimal --ar 16:9 --no color gradient
```

**showcase** `public/images/showcase-grid.webp` (1920x800)
```
split screen texture, left 0.9fr solid #080808, right 1.1fr subtle dot grid 24px, 2% white, hairline divider 1px #2B3139, premium --ar 21:9
```

**trust** `public/images/trust-numbers-bg.webp` (1920x600)
```
huge typographic background, faint 48px numbers 99.99% $42B+ ghosted at 2% white, void black, no text legibility, texture only --ar 16:5 --no color
```

**app-section phone** `public/images/phone-shadow.webp` (800x600)
```
soft shadow for floating phone, 24px blur, 60% black, no device, just shadow shape, transparent --ar 4:3
```

---

## 6. Finance 三子页头图 — `earn / loans / dual`

**统一尺寸** 1200x480, 暗色卡片上 1px 边框 `rgba(255,255,255,0.08)`，插画占右 40%

**Earn**
```
institutional yield illustration, stacked coins as geometric blocks, 3 blocks with 12% top highlight, void black, accent #17d4a2 12% soft glow, minimal, flat --ar 5:2 --no text star
```

**Loans**
```
collateral illustration, two interlocking L shapes representing loan-to-value, 65% fill, sharp, void black, accent #e8b64c  subtle, minimal --ar 5:2
```

**Dual Investment**
```
dual direction illustration, two opposing arrows as thin hairline 1px, 28.5% angle, branching, void black, dual tone white/gray, minimal --ar 5:2
```

**落地**：`public/images/finance-earn.webp` / `finance-loans.webp` / `finance-dual.webp`

---

## 7. 空状态 / 错误插画 — `AppEmpty` / 404

**落地**：`public/images/empty-orders.svg` (矢量) / `public/images/404-bg.webp`

```
empty state illustration, single hairline outline of orderbook, 1px stroke, 6% white, centered on void black, 40% canvas, institutional, no fill --ar 1:1 --no color emoji
```

---

## 8. Auth 弹窗/页 背景

**落地**：`public/images/auth-gradient.webp` (1200x1200)

```
dark modal backdrop, centered radial from #161616 to #050505, 72% opacity, blur 6px, no shapes, premium --ar 1:1
```

---

## 9. 一键批量生成 — 复制给 AI 工具

**Midjourney `/imagine` 批量**
```
/imagine prompt: minimal geometric logo mark D+E monogram, two chamfered rectangles 12deg cut, 24px grid, flat white on black, institutional --ar 1:1 --style raw --no star
/imagine prompt: dark terminal grid texture 32px hairline 2.5% white on #050505 seamless tileable --ar 1:1 --tile
/imagine prompt: soft institutional glow two radials white 3.5% and 2% on void black ultra subtle --ar 16:9
/imagine prompt: stacked geometric blocks yield illustration flat #17d4a2 soft --ar 5:2
```

**即梦 / Flux 中文批量**
```
生成1：极简几何D+E标志，两块斜切矩形12度，负空间，单色扁平，机构级
生成2：32px网格底纹，1px发丝线2.5%白，纯黑背景可平铺
生成3：顶部柔光晕，两处径向渐变3.5%白，极淡
```

---

## 10. 文件命名与引用约定（你生成后按此放，我零改动接入）

```
public/favicon.svg              # 矢量 favicon (已存在，覆盖)
public/apple-touch-icon.png     # 180x180
public/logo.svg                 # Logo 母体 (供 LogoMark.vue import)
public/images/hero-grid.webp
public/images/hero-glow.webp
public/images/terminal-grain.webp
public/images/product-mesh.webp
public/images/finance-earn.webp
public/images/finance-loans.webp
public/images/finance-dual.webp
public/images/empty-orders.svg
public/images/auth-gradient.webp
```

**CSS 引用示例（我侧已预留）**
```css
.hero-grid { background-image: url('/images/hero-grid.webp'), radial-gradient(...); }
```

---

**最后自检清单（生成后打勾）**
- [ ] Logo 缩到 16px 不糊、非星形
- [ ] 所有位图已压缩 `WebP 80%` / `SVG 已 svgo`
- [ ] 暗色下 1px 边框仍可见 (`#FFFFFF 8%`)
- [ ] 无文字/水印/彩色渐变

> 需要我基于你生成后的某一张直接替换 `LogoMark.vue` + `favicon.svg` + `hero-grid` 并 push 预览，@我文件名即可。
