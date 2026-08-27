<script setup lang="ts">
import { computed, ref, watch } from 'vue'

/**
 * 币种 logo：优先命中 cryptocurrency-icons 本地 SVG 资产（构建期内联），
 * 未收录的币种回退为首字母圆形徽标。
 * Vite 的 import.meta.glob 静态分析目录，打包只保留被引用文件——
 * 但 SVG 作为 <img> src 引用时全部命中依赖图，483 个小文件总体积可控（约 1MB），
 * 且均走浏览器缓存与 HTTP 压缩。
 */
const icons = import.meta.glob<string>('/node_modules/cryptocurrency-icons/svg/color/*.svg', {
  query: '?url',
  import: 'default',
  eager: true,
})

const props = withDefaults(
  defineProps<{
    /** 大写币种符号，如 BTC / ETH */
    asset: string
    /** 显示尺寸（px） */
    size?: number
  }>(),
  { size: 24 },
)

const failed = ref(false)
watch(
  () => props.asset,
  () => (failed.value = false),
)

const symbol = computed(() => props.asset.toUpperCase())
const iconUrl = computed(() => icons[`/node_modules/cryptocurrency-icons/svg/color/${symbol.value.toLowerCase()}.svg`] ?? null)

const USDT_LIKE: Record<string, string> = {
  USDT: '#26a17b',
  USDC: '#2775ca',
  DAI: '#f5ac37',
  FDUSD: '#3b7bff',
}

/** 未收录币种的确定性底色（稳定哈希取色板） */
const PALETTE = ['#4a6cf7', '#e8590c', '#0ca678', '#7048e8', '#f59f00', '#1098ad', '#d6336c']

const initialBg = computed(() => {
  if (USDT_LIKE[symbol.value]) return USDT_LIKE[symbol.value]
  let hash = 0
  for (let i = 0; i < symbol.value.length; i++) {
    hash = (hash * 31 + symbol.value.charCodeAt(i)) | 0
  }
  return PALETTE[Math.abs(hash) % PALETTE.length]!
})
</script>

<template>
  <img
    v-if="iconUrl && !failed"
    class="coin-icon"
    :src="iconUrl"
    :alt="symbol"
    :width="size"
    :height="size"
    loading="lazy"
    @error="failed = true"
  >
  <span
    v-else
    class="coin-icon coin-fallback font-num"
    :style="{ width: `${size}px`, height: `${size}px`, background: initialBg, fontSize: `${Math.round(size * 0.52)}px` }"
    :aria-label="symbol"
  >{{ symbol.slice(0, 1) }}</span>
</template>

<style scoped>
.coin-icon {
  display: inline-block;
  border-radius: 50%;
  flex-shrink: 0;
  object-fit: contain;
}

.coin-fallback {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-weight: 700;
}
</style>
