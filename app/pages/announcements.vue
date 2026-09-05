<script setup lang="ts">
import { computed } from 'vue'
import { Megaphone, Calendar } from '@lucide/vue'
import AppPanel from '@/components/ui/AppPanel.vue'
definePageMeta({ title: 'Announcements' })
const { t } = useI18n()
const list = computed(() => [
  { date: '2026-08-20', title: t('docs.ann1'), tag: t('docs.tagImportant') },
  { date: '2026-08-18', title: t('docs.ann2'), tag: t('docs.tagNew') },
  { date: '2026-08-12', title: t('docs.ann3'), tag: t('docs.tagUpdate') },
  { date: '2026-08-05', title: t('docs.ann4'), tag: t('docs.tagNotice') },
])
</script>
<template>
  <div class="page">
    <div class="hero"><h1>{{ t('docs.annTitle') }}</h1><p>{{ t('docs.annDesc') }}</p></div>
    <div class="list">
      <AppPanel v-for="item in list" :key="item.title" class="ann-card">
        <div class="ann-head"><span class="tag">{{ item.tag }}</span><span class="date"><Calendar :size="12"/>{{ item.date }}</span></div>
        <h3 class="ann-title"><Megaphone :size="16"/>{{ item.title }}</h3>
        <p class="ann-desc">{{ t('docs.annPlaceholder') }}</p>
      </AppPanel>
    </div>
  </div>
</template>
<style scoped>
.page{ max-width:800px; margin:0 auto; padding: var(--space-10) var(--space-6); }
.hero h1{ font-size:var(--text-h1); margin:0 0 var(--space-2); }
.hero p{ color: var(--color-text-secondary); margin:0 0 var(--space-6); }
.list{ display:flex; flex-direction:column; gap: var(--space-3); }
.ann-card{ padding: var(--space-4); }
.ann-head{ display:flex; align-items:center; justify-content:space-between; margin-bottom: var(--space-2); }
.tag{ padding:2px var(--space-2); background: var(--color-brand-soft); color: var(--color-brand); border-radius: var(--radius-chip); font-size: var(--text-label); font-weight:700; }
.date{ display:flex; align-items:center; gap:4px; font-size: var(--text-caption); color: var(--color-text-muted); }
.ann-title{ display:flex; align-items:center; gap:6px; margin:0 0 var(--space-1); font-size: var(--text-body); font-weight:700; }
.ann-desc{ margin:0; font-size: var(--text-sm); color: var(--color-text-secondary); }
</style>
