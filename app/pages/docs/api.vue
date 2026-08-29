<script setup lang="ts">
import { Code, Zap, Shield } from '@lucide/vue'
import AppPanel from '@/components/ui/AppPanel.vue'
definePageMeta({ title: 'API Docs' })
</script>
<template>
  <div class="page">
    <div class="hero"><Code :size="28" class="hero-icon"/><h1>API 文档</h1><p>REST 与 WebSocket 接入指南（前端模拟版，真实端点见 doc/frontend-api.md）。</p></div>
    <div class="grid">
      <AppPanel title="REST">
        <div class="code-block">
          <p><span class="method">GET</span> /api/exchange/public/markets</p>
          <p><span class="method">GET</span> /api/exchange/public/markets/tickers</p>
          <p><span class="method">GET</span> /api/exchange/public/markets/{market}/order-book</p>
          <p><span class="method">POST</span> /api/exchange/market/orders</p>
        </div>
      </AppPanel>
      <AppPanel title="WebSocket">
        <div class="code-block">
          <p><Zap :size="12"/> wss://{host}/ws/market/public?stream=global.tickers</p>
          <p><Zap :size="12"/> wss://{host}/ws/market/public?stream=btcusdt.trades</p>
          <p class="muted">订阅确认：{"success":{"message":"subscribed"}}</p>
        </div>
      </AppPanel>
      <AppPanel title="鉴权">
        <div class="code-block">
          <p><Shield :size="12"/> Cookie 会话（credentials: include）</p>
          <p class="muted">未激活：401 jwt.decode_and_verify · 等级不足：403 market.trade.not_permitted</p>
        </div>
      </AppPanel>
    </div>
  </div>
</template>
<style scoped>
.page{ max-width:1000px; margin:0 auto; padding: var(--space-10) var(--space-6); }
.hero{ margin-bottom: var(--space-6); }
.hero-icon{ color: var(--color-brand); margin-bottom: var(--space-2); }
h1{ font-size: var(--text-h1); margin:0 0 var(--space-2); }
.hero p{ color: var(--color-text-secondary); max-width:600px; }
.grid{ display:grid; grid-template-columns: repeat(auto-fill,minmax(300px,1fr)); gap: var(--space-4); }
.code-block{ padding: var(--space-3); background: var(--color-surface-input); border-radius: var(--radius-field); font-family: var(--font-mono); font-size: var(--text-sm); display:flex; flex-direction:column; gap:6px; }
.method{ color: var(--color-brand); font-weight:700; }
.muted{ color: var(--color-text-muted); font-size: var(--text-caption); }
</style>
