<script setup lang="ts">
import { DEFAULT_SYMBOL } from '@/utils/constants'

definePageMeta({ title: '委托单', middleware: 'auth', requiresAuth: true })

const { t } = useI18n()
const localePath = useLocalePath()
</script>

<template>
  <div class="orders-page">
    <h1 class="page-title">{{ t('orders.title') }}</h1>
    <p class="page-desc">{{ t('orders.desc') }}</p>

    <div class="notice-card">
      <p class="notice-text">
        {{ t('orders.notice') }}
        <router-link :to="localePath(`/trade/spot/${DEFAULT_SYMBOL}`)">{{ t('orders.spot') }}</router-link>
        {{ t('orders.or') }}
        <router-link :to="localePath(`/trade/futures/${DEFAULT_SYMBOL}`)">{{ t('orders.futures') }}</router-link>
        {{ t('orders.viewNotice') }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.orders-page {
  max-width: 960px;
  margin: 0 auto;
  padding: 32px 20px 64px;
}

.page-title {
  margin: 0 0 8px;
  font-size: 26px;
  color: var(--color-text);
}

.page-desc {
  margin: 0 0 24px;
  font-size: 13px;
  color: var(--color-text-secondary);
}

.notice-card {
  padding: 20px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  background: var(--color-bg-panel);
}

.notice-text {
  margin: 0;
  font-size: 14px;
  line-height: 1.8;
  color: var(--color-text);
}

.notice-text a {
  color: var(--color-accent);
  text-decoration: none;
}

.notice-text a:hover {
  text-decoration: underline;
}
</style>