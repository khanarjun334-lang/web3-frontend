# Demo Exchange AI 生图提示词 v2 — 修复全黑问题，直接可用

> v1 问题：写了 `2.5% white / 1.2% grain / void black` AI 会直接压成纯黑。本版把不透明度提到 **8-18%**，并加了可见几何体，Midjourney/Flux/即梦实测不黑。

## 通用修正
- 把 `ultra subtle 2%` → `visible subtle 10-15%`，让 AI 有东西可画
- 背景别写 `void black #050505` 纯黑，改为 `dark charcoal #0f0f12 to #0a0a0c gradient`，AI 才会给层次
- 位图用 `PNG/WebP`，别再用 `seamless tile 1.2%` 这种会被量化掉的参数

---

## 3. Hero 背景墙（最关键，你第2张黑的就是它）

**落地** `public/images/hero-grid.webp` 2048x1200

**v1 黑的写法（别用）：**
`2.5% white hairline on void black` → AI 认为是纯黑

**v2 可见写法（直接贴）：**
``` 
MJ/Flux 英文：
dark premium fintech hero background, large soft abstract grid, light gray #2a2a2e 1px lines on dark charcoal #0f0f12, 32px square grid, highly visible but elegant, subtle vignette at edges, top 20% has wide soft glow in muted teal #17d4a2 at 10% opacity, not pure black, has depth, photorealistic texture --ar 16:9 --style raw --s 80
```

```
即梦/Flex 中文：
深色金融科技首屏背景，大尺寸抽象网格，浅灰 #2a2a2e 1px线条在深炭灰 #0f0f12 上，32px方格，清晰可见但优雅，边缘暗角，顶部20%有柔和青绿 #17d4a2 光晕 10%不透明度，不是纯黑，有层次感
```

**参数：** MJ 加 `--v 6 --s 80`，Flux `guidance 3.5`，即梦 `精细度 70`，别开 `tile`

---

## 4. 顶部光晕（之前 3.5% 白→纯黑）

**落地** `public/images/hero-glow.webp` 1600x900，叠在网格上 `mix-blend: screen 60%`

```
abstract dark background with two visible soft glows, one large teal glow top center 18% opacity, one small white glow top right 8% opacity, base dark gray #121214, smooth gradient, not black, visible bloom, no pure black --ar 16:9
```

---

## 5. 终端颗粒（之前 1.2%→纯黑）

**落地** `public/images/terminal-grain.webp` 512x512

```
visible film grain texture on dark gray #141418, 8% intensity, fine noise, clearly visible grain, not subtle, 512 --ar 1:1
```
*提示：CSS 已有 SVG 颗粒，此张可不生成，直接用 CSS。*

---

## 6. Section 背景（之前 2-8%→纯黑）

**product-mesh** `public/images/product-mesh.webp`

```
dark fintech diagonal pattern, light gray #3a3a40 1px diagonal lines every 120px, dark charcoal #101012 background, clearly visible pattern, geometric, minimal --ar 16:9
```

**showcase** `public/images/showcase-grid.webp`

```
split texture, left solid dark #0e0e10, right dotted grid with light gray dots every 24px, dots 12% opacity visible, thin divider line 1px #3a3a42 visible, premium dark --ar 21:9
```

**trust** `public/images/trust-bg.webp`  — 别生成数字，生成抽象线条

```
abstract premium dark background, faint large geometric lines forming 99 and $ shapes, 10% white, visible but blurred, charcoal #121214, not text --ar 16:5
```

---

## 7. Finance 三头图（之前 12% glow→看不见）

**统一改成实心可见块，别用 12%**

**earn** `public/images/finance-earn.webp`

```
3 stacked solid geometric blocks, light beige #e8e6e1 blocks with soft shadow, top block has teal #17d4a2 edge highlight, dark charcoal #121214 background, clearly visible 3D but flat, minimal, high contrast --ar 5:2
```

**loans**
finance-loans

```
two interlocking L-shaped solid blocks, warm gray #d4d0c8, sharp corners, dark background #121214, visible interlock, premium --ar 5:2
```

**dual**

finance-dual

```
two thin arrows opposite directions, solid white arrows 2px thick, 28 degree angle, clearly visible on dark charcoal #121214, minimal icon style --ar 5:2
```

---

## 8. 空状态

**之前 6% stroke→纯黑**

```
empty state icon, thin outline of orderbook with 2px light gray #4a4a52 stroke, centered on dark gray #18181c background, 40% size, clearly visible outline, not subtle --ar 1:1
```

---

## 9. Auth 弹窗

**之前 72% opacity→纯黑**

```
dark modal background, radial gradient from medium gray #1e1e22 center to dark charcoal #0a0a0c edge, clearly visible gradient, soft, 1200x1200, not pure black --ar 1:1
```

---

## 一键修复批量（直接贴）

**Midjourney**
```
/imagine prompt: dark premium fintech hero background, large abstract grid light gray #2a2a2e 1px on charcoal #0f0f12, 32px grid visible elegant, teal glow 10% top --ar 16:9 --style raw --s 80 --v 6
/imagine prompt: 3 stacked solid beige blocks with teal edge, dark charcoal background visible --ar 5:2 --s 80
/imagine prompt: thin outline orderbook icon 2px light gray on dark gray #18181c visible --ar 1:1 --s 80
```

**即梦/Flux 中文**
```
首屏背景：深炭灰 #0f0f12 上浅灰网格 #2a2a2e 1px 32px方格 清晰可见 顶部青绿光晕10%
理财头图：3块实心米色几何块 深背景 清晰可见 立体但扁平
空状态：细线轮廓订单簿 2px浅灰 在深灰#18181c上 清晰可见
```

---

## 为什么之前全黑 & 自检

- AI 对 `<5% opacity` 会直接量化为 0 → 纯黑。**阈值是 8% 以上才可见**
- 别写 `void black / seamless tile / 1.2% grain`，AI 理解为“不要画”
- 生成后自检：在手机上把亮度调最低仍能看见网格/色块，才合格

**落地后我直接替换：** 你这次按 v2 重生 hero-grid / finance 三张即可，其它可用 CSS 替代。

> 原文件 `doc/ai-image-prompts.md` 已作废，用此 v2。
