<script setup lang="ts">
import { computed, ref, watch } from 'vue'

/**
 * 币种 logo：按需加载 cryptocurrency-icons，避免 eager:true 把 483 个 SVG 一次性打进首屏 JS（≈1MB）。
 * 热门币通过 Vite glob 懒加载，命中时才发起请求；未命中直接回退字母徽标，零开销。
 */
const iconModules = import.meta.glob<string>('/node_modules/cryptocurrency-icons/svg/color/*.svg', {
  query: '?url',
  import: 'default',
  eager: false,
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
const iconUrl = ref<string | null>(null)

const LOCAL_ICONS = new Set(['BTC', 'ETH', 'BNB', 'DOGE', 'SOL', 'TRUMP', 'USD', 'USDT', 'USDC'])

const symbol = computed(() => props.asset.toUpperCase())
const isLocalIcon = computed(() => LOCAL_ICONS.has(symbol.value) || LOCAL_ICONS.has(symbol.value.replace('USDT', '').replace('USDC', '')))

async function loadIcon(sym: string) {
  failed.value = false
  // 优先使用本地挑选的图标（/public/icons）— 你提供的 *1 套
  if (LOCAL_ICONS.has(sym)) {
    const local = sym === 'USDT' || sym === 'USDC' ? 'usd' : sym.toLowerCase()
    iconUrl.value = `/icons/${local}.webp`
    return
  }
  if (LOCAL_ICONS.has(sym.replace('USDT', '').replace('USDC', ''))) {
    const base = sym.replace('USDT', '').replace('USDC', '')
    if (LOCAL_ICONS.has(base)) {
      iconUrl.value = `/icons/${base.toLowerCase()}.webp`
      return
    }
  }
  const key = `/node_modules/cryptocurrency-icons/svg/color/${sym.toLowerCase()}.svg`
  const loader = iconModules[key] as (() => Promise<string>) | undefined
  if (!loader) {
    iconUrl.value = null
    return
  }
  try {
    const url = await loader()
    if (sym === symbol.value) iconUrl.value = url
  } catch {
    iconUrl.value = null
  }
}

watch(
  symbol,
  (sym) => {
    void loadIcon(sym)
  },
  { immediate: true },
)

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
  <span v-if="iconUrl && !failed" class="coin-icon-wrap" :class="{ local: isLocalIcon }" :style="{ width: `${size}px`, height: `${size}px` }">
    <img
      class="coin-icon"
      :src="iconUrl"
      :alt="symbol"
      :width="size"
      :height="size"
      loading="lazy"
      @error="failed = true"
    >
  </span>
  <span
    v-else
    class="coin-icon coin-fallback font-num"
    :style="{ width: `${size}px`, height: `${size}px`, background: initialBg, fontSize: `${Math.round(size * 0.52)}px` }"
    :aria-label="symbol"
  >{{ symbol.slice(0, 1) }}</span>
</template>

<style scoped>
.coin-icon {
  display: block;
  border-radius: 50%;
  object-fit: contain;
}
.coin-icon-wrap{
  display:inline-flex;
  align-items:center;
  justify-content:center;
  border-radius:50%;
  overflow:hidden;
  flex-shrink:0;
}
.coin-icon-wrap.local{
  background:#fff;
  box-shadow: 0 0 0 1px rgba(0,0,0,0.04);
}
.coin-icon-wrap:not(.local) .coin-icon{
  border-radius:50%;
}
.coin-fallback {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-weight: 700;
}
</style>
