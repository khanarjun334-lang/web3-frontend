<script setup lang="ts">
definePageMeta({ title: '404' })
const { t } = useI18n()
const localePath = useLocalePath()
</script>

<template>
  <div class="notfound">
    <h1 class="code">404</h1>
    <p class="desc">{{ t('common.notFound', '页面不存在') }}</p>
    <NuxtLink :to="localePath('/')" class="home">{{ t('common.backHome', '回首页') }}</NuxtLink>
  </div>
</template>

<style scoped>
.notfound { max-width: 560px; margin: 0 auto; padding: 96px 24px; text-align: center; }
.code { font-size: 64px; margin: 0 0 12px; color: var(--color-text-primary); }
.desc { color: var(--color-text-secondary); margin: 0 0 24px; }
.home { color: var(--color-brand); font-weight: 600; text-decoration: none; }
</style>
