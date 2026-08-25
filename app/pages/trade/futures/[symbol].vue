<script setup lang="ts">
import { computed } from 'vue'
import TradingTerminal from '~/components/trading/TradingTerminal.vue'
import { DEFAULT_SYMBOL, isValidSymbolFormat } from '~/utils/constants'

definePageMeta({
  layout: 'trading',
  /** 交易终端关闭页面过渡，避免路由参数切换时重复动画 */
  pageTransition: false,
  /** 非法交易对格式直接 404（由 router.options 兜底回首页）；市场集合是动态的，只做格式校验 */
  validate(route) {
    return isValidSymbolFormat(String(route.params.symbol))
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