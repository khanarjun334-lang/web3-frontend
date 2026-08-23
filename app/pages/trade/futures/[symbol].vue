<script setup lang="ts">
import { computed } from 'vue'
import TradingTerminal from '~/components/trading/TradingTerminal.vue'
import { DEFAULT_SYMBOL, SUPPORTED_SYMBOLS } from '~/utils/constants'

definePageMeta({
  layout: 'trading',
  /** 非法交易对直接 404（由 router.options 兜底回首页） */
  validate(route) {
    return (SUPPORTED_SYMBOLS as readonly string[]).includes(String(route.params.symbol))
  },
})

const route = useRoute()
const { t } = useI18n()

/** 页面骨架：路由参数 symbol 驱动终端；key 保证切换交易对时重建组件 */
const symbol = computed(() => String(route.params.symbol ?? DEFAULT_SYMBOL))

useHead({ title: `${t('trading.perp')} · ${symbol.value}` })
</script>

<template>
  <TradingTerminal market="futures" :symbol="symbol" :key="symbol" />
</template>