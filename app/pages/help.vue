<script setup lang="ts">
import { computed } from 'vue'
import { HelpCircle, Book, MessageCircle } from '@lucide/vue'
import AppPanel from '@/components/ui/AppPanel.vue'
definePageMeta({ title: 'Help Center' })
const { t } = useI18n()
const faqs = computed(() => [
  { q: t('docs.faq1q'), a: t('docs.faq1a') },
  { q: t('docs.faq2q'), a: t('docs.faq2a') },
  { q: t('docs.faq3q'), a: t('docs.faq3a') },
])
</script>
<template>
  <div class="page">
    <div class="hero"><HelpCircle :size="28" class="hero-icon"/><h1>{{ t('docs.helpTitle') }}</h1><p>{{ t('docs.helpDesc') }}</p></div>
    <div class="grid">
      <AppPanel class="help-card"><Book :size="20" class="card-icon"/><h3>{{ t('docs.guideTitle') }}</h3><p>{{ t('docs.guideDesc') }}</p></AppPanel>
      <AppPanel class="help-card"><MessageCircle :size="20" class="card-icon"/><h3>{{ t('docs.supportTitle') }}</h3><p>{{ t('docs.supportDesc') }}</p></AppPanel>
    </div>
    <AppPanel :title="t('docs.faqTitle')" class="faq-panel">
      <div class="faq-list">
        <div v-for="item in faqs" :key="item.q" class="faq-item">
          <h4>{{ item.q }}</h4><p>{{ item.a }}</p>
        </div>
      </div>
    </AppPanel>
  </div>
</template>
<style scoped>
.page{ max-width:900px; margin:0 auto; padding: var(--space-10) var(--space-6); }
.hero{ text-align:center; margin-bottom: var(--space-6); }
.hero-icon{ color: var(--color-brand); margin-bottom: var(--space-2); }
h1{ font-size:var(--text-h1); margin:0 0 var(--space-2); }
.hero p{ color: var(--color-text-secondary); }
.grid{ display:grid; grid-template-columns: repeat(2,1fr); gap: var(--space-4); margin-bottom: var(--space-6); }
.help-card{ padding: var(--space-5); display:flex; flex-direction:column; gap: var(--space-2); }
.card-icon{ color: var(--color-brand); }
.help-card h3{ margin:0; }
.help-card p{ margin:0; font-size: var(--text-sm); color: var(--color-text-secondary); }
.faq-panel{ padding: var(--space-4); }
.faq-list{ display:flex; flex-direction:column; gap: var(--space-4); }
.faq-item h4{ margin:0 0 4px; font-size: var(--text-body); }
.faq-item p{ margin:0; font-size: var(--text-sm); color: var(--color-text-secondary); }
@media(max-width:700px){ .grid{ grid-template-columns:1fr; } }
</style>
