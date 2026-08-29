<script setup lang="ts">
import { HelpCircle, Book, MessageCircle } from '@lucide/vue'
import AppPanel from '@/components/ui/AppPanel.vue'
definePageMeta({ title: 'Help Center' })
const faqs = [
  { q: '如何充值？', a: '进入资产页→充值→复制地址→链上转账。前端模拟地址生成。' },
  { q: '杠杆交易如何强平？', a: '当保证金率低于 110% 时触发，Mock 引擎每秒刷新。' },
  { q: '策略会亏损吗？', a: '震荡网格在单边趋势中可能浮亏，定投摊平成本。' },
]
</script>
<template>
  <div class="page">
    <div class="hero"><HelpCircle :size="28" class="hero-icon"/><h1>帮助中心</h1><p>常见问题与新手指南，前端模拟内容。</p></div>
    <div class="grid">
      <AppPanel class="help-card"><Book :size="20" class="card-icon"/><h3>新手指南</h3><p>注册、认证、买币到交易全流程。</p></AppPanel>
      <AppPanel class="help-card"><MessageCircle :size="20" class="card-icon"/><h3>联系客服</h3><p>7×24 在线，平均响应 &lt; 2 分钟（Mock）。</p></AppPanel>
    </div>
    <AppPanel title="常见问题" class="faq-panel">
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
