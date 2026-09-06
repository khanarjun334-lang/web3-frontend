# 全站图片资产清单与出图 Prompt（v4 — 质感升级完整版）

> 使用方式：按优先级出图 → 图片放入 `public/images/`（文件名按下表）→ 告诉我，我负责接入与构图微调。
>
> 通用规格约定：
> - 背景类：输出 WebP/PNG，宽度 ≥ 出图标注尺寸的 2x；暗调背景注意与纯黑 (#000) 或深翡翠的融合
> - 插画类：**透明背景**，主体偏右构图（左侧留白给文案）
> - 风格统一关键词（每个 prompt 已内嵌）：glassmorphic, soft glow, premium SaaS illustration,
>   emerald green palette, cinematic lighting, no text
> - 色彩纪律：全站只有 翡翠绿 #17d4a2 / 琥珀 #E8B64C / 警示红 三个彩色家族，出图严禁引入紫、粉、蓝紫

---

## P0 — 首页（质感提升最大）

### 1. `hero-bg.webp` — 首页黑幕主背景（全幅）
- 尺寸：2400×1200（视口 2x），暗调
- 用法：`.hero::before` 替换现有纯 CSS 辉光，opacity 叠加在纯黑上
- **Prompt（中）**：深邃的纯黑背景上，右侧悬浮一组抽象的玻璃质感交易终端面板，
  翡翠绿 #17d4a2 与白色的柔和霓虹光，K 线与深度图元素在面板间漂浮，形成纵深感，
  电影级打光，极简构图，左侧大面积留黑给文案，无文字，暗调，超高品质 SaaS 官网主视觉
- **Prompt（EN）****: On a deep pure-black background, a cluster of abstract glassmorphic
  trading terminal panels floating on the right side, soft emerald green #17d4a2 and white
  neon glow, candlestick and order-depth elements drifting between panels creating depth,
  cinematic lighting, ultra-minimal, large empty black space on the left for copy, no text,
  dark mood, premium SaaS hero visual

### 2. `card-spot.webp` — 现货大卡插画（透明底，替换 SVG）
- 尺寸：1200×800，透明背景，主体偏右
- 用法：替换现货卡 `<svg class="bc-art">`
- **Prompt（中）**：3D 等距风格的玻璃质感交易行情面板，悬浮在透明背景上，
  翡翠绿 #17d4a2 与白色的柔和发光，面板内有绿色蜡烛图、一条上升趋势线和一个小价格胶囊，
  边缘白色轮廓光，极简干净的高级 SaaS 插画，无文字
- **Prompt（EN）**: Isometric 3D glassmorphic trading chart panel floating on transparent
  background, soft emerald #17d4a2 and white glow, green candlesticks with an upward trend
  line and a small price pill inside, white rim light, minimal clean premium SaaS
  illustration, no text

### 3. `card-buy.webp` — 买币大卡插画（透明底，替换 SVG）
- 尺寸：1200×800，透明背景，主体偏右
- **Prompt（中）**：3D 等距风格的玻璃质感银行卡与一摞金币，悬浮在透明背景上，
  银行卡带芯片和双圆支付标记，金币堆叠并散落两枚，琥珀金 #E8B64C 与白色柔和发光，
  极简高级 SaaS 插画，无文字
- **Prompt（EN）**: Isometric 3D glassmorphic credit card with a stack of gold coins
  floating on transparent background, card with chip and double-circle payment mark,
  amber gold #E8B64C and white soft glow, minimal premium SaaS illustration, no text

### 4. `stats-1..4.webp` — 统计彩块背景纹理（4 张）
- 尺寸：800×520 各一张，暗调，可整卡裁切
- 用法：四块统计彩卡的 `background-image`（叠加在现有渐变上，营造真实材质而非平涂）
- **Prompt（中）**（×4 变体，风格一致）：
  1. 翡翠绿玻璃质感波浪光纹，深色底，柔和发光，抽象无主体
  2. 深色太空中的翡翠绿星球弧线光，地平线光晕，抽象无文字
  3. 暗调翡翠绿极光曲线流动，深邃氛围，抽象无主体
  4. 墨绿背景上的细密网格脉冲光点，科技感，抽象无文字
- **Prompt（EN）** (consistent series): abstract dark background texture with emerald
  glass wave light / planet-arc horizon glow on deep space / flowing dark aurora curves /
  fine grid pulse dots on dark green; soft glow, no text, no subject, premium tech mood

---

## P1 — 全局高频位

### 5. `auth-bg.webp` — 登录/注册背景（全幅，很暗）
- 尺寸：2400×1200
- 用法：`auth.vue` 的 `.auth-glow` 增强，居中卡片后面提供氛围
- **Prompt（中）**：近乎纯黑的背景，中央有一团非常柔和的翡翠绿光晕，
  如同暗室中的一束环境光，极简，无任何主体和文字，暗调，大量留黑
- **Prompt（EN）**: A nearly pure-black background with a single very soft emerald green
  halo of light at the center, like ambient light in a dark room, ultra-minimal,
  no subject, no text, mostly black

### 6. `empty-1..3.webp` — 空态小插画（3 张，透明底）
- 尺寸：480×360，透明背景
- 用法：AppEmpty 空态组件（无数据/无订单/无收藏）替换单一图标，质感细节
- **Prompt（中）**：极简 3D 玻璃质感小场景插画，分别是：空托盘、空白清单夹、
  一颗孤独的星星盒；翡翠绿与白色柔光，浅灰底透明背景，圆润可爱但高级，无文字
- **Prompt（EN）**: Minimal 3D glassmorphic tiny scene illustrations: an empty tray /
  a blank clipboard / a lone star in a box; emerald and white soft glow, transparent
  background, rounded and friendly yet premium, no text

### 7. `profile-cover.webp` — 个人中心顶部横幅
- 尺寸：2000×420，暗调
- 用法：profile.vue hero 背景（当前为纯色）
- **Prompt（中）**：深邃黑底的宽幅抽象背景，右侧有柔和的翡翠绿玻璃几何碎片漂浮，
  极简，无文字，左侧留黑，暗调
- **Prompt（EN）**: Wide abstract banner on deep black, soft emerald glass shards
  floating on the right, minimal, no text, left side kept black, dark mood

---

## P2 — 补充位

### 8. `finance-*.webp` 升级（3 张）— 理财三页现有小图升级为质感插画
- 尺寸：1000×600，透明底，主体偏上（页面 hero 布局）
- Prompt 模式同 2/3：玻璃质感活期宝箱（earn）/ 玻璃抵押金库+钥匙（loans）/
  双向箭头天平（dual），翡翠+琥珀双色系

### 9. `cta-bg.webp` — 首页尾幕 CTA 背景（全幅，很暗）
- 尺寸：2400×1000
- **Prompt（中）**：纯黑背景底部升起的极柔和翡翠绿光海，抽象，无主体，无文字，大量留黑
- **Prompt（EN）**: A very soft emerald sea of light rising from the bottom on pure black,
  abstract, no subject, no text, mostly black

### 10. `testi-texture.webp` — 评价白幕纹理（全幅，很淡）
- 尺寸：2400×1200，淡薄荷底
- **Prompt（中）**：淡薄荷绿 #DFF7EE 背景上极淡的纸张纹理与柔和白色光斑，抽象，无主体，
  越淡越好，作为浅色分区的呼吸感背景
- **Prompt（EN）**: Very subtle paper grain and soft white light patches on pale mint
  #DFF7EE background, abstract, no subject, extremely subtle

---

## 已废弃孤儿资产（可删除）
`hero-glow.webp`、`hero-grid.webp`、`product-mesh.webp`、`showcase-grid.webp`、
`terminal-grain.webp`、`trust-bg.webp`、`logo.webp` — 旧版首页遗留，当前无代码引用
（terminal-grain 可留作交易页纹理备选）。

## 交付与接入
1. 出图后把文件放到任意目录并告诉我（或直接放 `public/images/`）
2. 我统一做：规格检查 → WebP 压缩 → 接入对应槽位 → 构图参数微调 → 截图验证
