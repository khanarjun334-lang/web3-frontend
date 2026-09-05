# AI 插画出图 Prompt（v3 — HitPaw 式首页大卡/主视觉）

> 用途：替换首页当前的手绘 SVG 占位插画。生成后把图放进 `public/images/`，
> 然后在 `app/pages/index.vue` 中把对应的 `<svg class="bc-art">` 替换为
> `<img class="bc-art" src="/images/xxx.webp" alt="">` 即可（样式已兼容）。
>
> 通用设置：Midjourney 用 `--ar 3:2 --style raw`；DALL-E/GPT-4o 按描述直出；
> 背景一律透明或纯色便于去除；主体偏右构图（左侧留白给文案）。

---

## 1. 现货终端卡（翡翠绿卡，替换当前 SVG 行情面板）

**中文**：3D 等距风格的玻璃质感交易行情面板，悬浮在纯色翡翠绿背景上（#0B8F5E 到 #34F5C5 渐变），
面板内有绿色蜡烛图、一条上升趋势线和一个小价格标签，边缘有柔和的白色发光，
极简、干净、高级 SaaS 插画风格，无文字，透明背景，主体居右。

**English**: Isometric 3D glassmorphic trading chart panel floating on solid emerald
green background (#0B8F5E to #34F5C5 gradient), glowing green candlestick chart inside,
an upward trend line and a small price pill, soft white rim light, minimal clean premium
SaaS illustration style, no text, transparent background, subject composed to the right.

## 2. 快捷买币卡（琥珀卡，替换当前 SVG 银行卡）

**中文**：3D 等距风格的玻璃质感银行卡与一摞金币，悬浮在纯色琥珀橙背景上（#E89B3C 到 #FFE1A0 渐变），
银行卡带芯片和圆形支付标记，金币堆叠并散落两枚，柔和白色轮廓光，
极简高级 SaaS 插画风格，无文字，透明背景，主体居右。

**English**: Isometric 3D glassmorphic credit card with a stack of gold coins floating
on solid amber background (#E89B3C to #FFE1A0 gradient), card with chip and payment mark,
soft white rim light, minimal premium SaaS illustration style, no text, transparent
background, subject composed to the right.

## 3. Hero 主视觉（可选，黑幕右侧/背景）

**中文**：深黑色背景中悬浮的抽象交易终端玻璃面板群，翡翠绿与白色霓虹光，
K 线与深度图元素漂浮构成纵深，电影级打光，超简洁构图，无文字，暗调，
适合作为深色官网首屏的右侧或背景主视觉，透明背景或纯黑背景。

**English**: Abstract floating glass trading terminal panels on deep black background,
emerald green and white neon accents, candlestick and depth elements drifting in depth,
cinematic lighting, ultra-minimal composition, no text, dark mood, suitable as hero
visual for a dark landing page, transparent or pure black background.

## 4. 统计块配图（可选，四块彩卡的背景纹理）

**中文**：四组抽象几何光效纹理，分别为：翠绿渐变波纹、深空地球弧线光、
紫绿极光曲线、墨绿网格脉冲；每组都是柔和发光的抽象背景，无文字无主体，
适合做小尺寸统计卡的背景贴图，透明背景。

**English**: Four sets of abstract geometric light textures: emerald gradient waves,
deep-space planet arc glow, aurora curves, dark green grid pulse; each a soft glowing
abstract background, no text no subject, suitable as background texture for small
stat tiles, transparent background.

---

## 替换步骤

1. 生成 4 张图（WebP/PNG，建议 2x 尺寸，如 900×600）
2. 压缩后放入 `public/images/`（命名：`card-spot.webp`、`card-buy.webp`、`hero-visual.webp`、`stats-*.webp`）
3. `index.vue` 中对应 `<svg class="bc-art">…</svg>` 整块替换为
   `<img class="bc-art" src="/images/card-spot.webp" alt="" loading="lazy">`
4. 若构图需要微调，改 `.bc-art` 的 `width/position` 即可，样式层已抽象好
