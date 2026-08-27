<script setup lang="ts">
import { computed } from 'vue'
import { Construction } from '@lucide/vue'
import AppEmpty from '~/components/common/AppEmpty.vue'
import AppButton from '~/components/ui/AppButton.vue'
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

/** 合约后端接口尚未提供：保留路由与入口，页面呈现「功能未实现」占位 */
const symbol = computed(() => String(route.params.symbol ?? DEFAULT_SYMBOL))

useHead({ title: `${t('trading.perp')} · ${symbol.value}` })
</script>

<template>
  <div class="futures-placeholder">
    <AppEmpty :icon="Construction" :text="t('trading.futuresNotImplemented')">
      <template #actions>
        <p class="placeholder-hint">{{ t('trading.futuresNotImplementedHint') }}</p>
        <AppButton variant="secondary" size="sm" @click="navigateTo(`/trade/spot/${symbol}`)">
          {{ t('trading.goSpot') }}
        </AppButton>
      </template>
    </AppEmpty>
  </div>
</template>

<style scoped>
.futures-placeholder {
  min-height: 100dvh;
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-6);
  box-sizing: border-box;
  background: var(--color-bg);
}

.placeholder-hint {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
  text-align: center;
}
</style>
