<script setup lang="ts">
import { Megaphone, Calendar } from '@lucide/vue'
import AppPanel from '@/components/ui/AppPanel.vue'
definePageMeta({ title: 'Announcements' })
const list = [
  { date: '2026-08-20', title: '系统升级公告：撮合引擎 V2 上线', tag: '重要' },
  { date: '2026-08-18', title: '新增 SOL/USDT 现货交易对', tag: '上新' },
  { date: '2026-08-12', title: '杠杆交易前端 Mock 上线说明', tag: '更新' },
  { date: '2026-08-05', title: 'API 限流策略调整', tag: '公告' },
]
</script>
<template>
  <div class="page">
    <div class="hero"><h1>公告中心</h1><p>平台动态与产品更新，前端模拟数据。</p></div>
    <div class="list">
      <AppPanel v-for="item in list" :key="item.title" class="ann-card">
        <div class="ann-head"><span class="tag">{{ item.tag }}</span><span class="date"><Calendar :size="12"/>{{ item.date }}</span></div>
        <h3 class="ann-title"><Megaphone :size="16"/>{{ item.title }}</h3>
        <p class="ann-desc">详情内容为前端模拟占位，点击可扩展。</p>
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
