<script setup lang="ts">
import { ref, computed } from 'vue'
import { useMockStrategyStore } from '@/stores/mockStrategy'
import { Bot, TrendingUp, RefreshCw, Play, Pause, Trash2, Plus } from '@lucide/vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppPanel from '@/components/ui/AppPanel.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'

definePageMeta({ title: 'Strategy Trading' })

const { t } = useI18n()
const store = useMockStrategyStore()

const showCreate = ref(false)
const formName = ref('')
const formType = ref<'grid' | 'dca' | 'rebalance'>('grid')
const formSymbol = ref('BTCUSDT')
const deleteId = ref<string | null>(null)

const typeMeta = computed<Record<string, { icon: typeof Bot; label: string; desc: string }>>(() => ({
  grid: { icon: Bot, label: t('strategy.grid'), desc: t('strategy.gridDesc') },
  dca: { icon: TrendingUp, label: t('strategy.dca'), desc: t('strategy.dcaDesc') },
  rebalance: { icon: RefreshCw, label: t('strategy.rebalance'), desc: t('strategy.rebalanceDesc') },
}))

function setFormType(k: string) {
  formType.value = k as typeof formType.value
}

async function onCreate() {
  if (!formName.value.trim()) return
  await store.createStrategy({ name: formName.value.trim(), type: formType.value, symbol: formSymbol.value.toUpperCase() })
  formName.value = ''
  showCreate.value = false
}

const stats = computed(() => ({
  running: store.strategies.filter((s) => s.status === 'running').length,
  totalProfit: Math.round(store.strategies.reduce((a, s) => a + s.profit, 0) * 100) / 100,
}))
</script>

<template>
  <div class="strategy-page">
    <div class="page-head">
      <div>
        <h1 class="title">{{ t('strategy.title') }}</h1>
        <p class="desc">{{ t('strategy.desc') }}</p>
      </div>
      <AppButton variant="primary" @click="showCreate = true"><Plus :size="16" />{{ t('strategy.create') }}</AppButton>
    </div>

    <div class="stat-row">
      <AppPanel class="stat-card"><span class="stat-label">{{ t('strategy.running') }}</span><span class="stat-value font-num">{{ stats.running }}</span></AppPanel>
      <AppPanel class="stat-card"><span class="stat-label">{{ t('strategy.totalProfit') }} (USDT)</span><span class="stat-value font-num" :class="stats.totalProfit >= 0 ? 'up' : 'down'">{{ stats.totalProfit > 0 ? '+' : '' }}{{ stats.totalProfit }}</span></AppPanel>
      <AppPanel class="stat-card"><span class="stat-label">{{ t('strategy.total') }}</span><span class="stat-value font-num">{{ store.strategies.length }}</span></AppPanel>
    </div>

    <AppPanel :title="t('strategy.myStrategies')" flush>
      <div class="strat-grid">
        <div v-for="s in store.strategies" :key="s.id" class="strat-card">
          <div class="strat-head">
            <div class="strat-icon"><component :is="typeMeta[s.type]!.icon" :size="18" /></div>
            <div class="strat-meta">
              <h3 class="strat-name">{{ s.name }}</h3>
              <p class="strat-sub">{{ s.symbol }} · {{ typeMeta[s.type]!.label }} · <span :class="s.status === 'running' ? 'up' : 'muted'">{{ s.status === 'running' ? t('strategy.running') : t('strategy.paused') }}</span></p>
            </div>
            <span class="apr-badge font-num">{{ s.apr }}% APR</span>
          </div>
          <p class="strat-desc">{{ typeMeta[s.type]!.desc }}</p>
          <div class="strat-foot">
            <span class="profit font-num" :class="s.profit >= 0 ? 'up' : 'down'">{{ s.profit > 0 ? '+' : '' }}{{ s.profit }} USDT</span>
            <div class="foot-actions">
              <button type="button" class="icon-btn" :title="s.status === 'running' ? t('strategy.pause') : t('strategy.resume')" @click="store.toggle(s.id)">
                <component :is="s.status === 'running' ? Pause : Play" :size="14" />
              </button>
              <button type="button" class="icon-btn danger" :title="t('common.delete')" @click="deleteId = s.id"><Trash2 :size="14" /></button>
            </div>
          </div>
        </div>
      </div>
    </AppPanel>

    <!-- 创建弹窗 -->
    <div v-if="showCreate" class="modal-mask" @click.self="showCreate = false">
      <div class="modal-card">
        <h3 class="modal-title">{{ t('strategy.create') }}</h3>
        <AppInput v-model="formName" :label="t('strategy.nameLabel')" :placeholder="t('strategy.namePlaceholder')" />
        <div class="type-seg">
          <button v-for="(m, k) in typeMeta" :key="k" type="button" class="type-btn" :class="{ active: formType === k }" @click="setFormType(k)">
            <component :is="m.icon" :size="16" />{{ m.label }}
          </button>
        </div>
        <AppInput v-model="formSymbol" :label="t('strategy.symbolLabel')" placeholder="BTCUSDT" />
        <div class="modal-actions">
          <AppButton variant="ghost" @click="showCreate = false">{{ t('common.cancel') }}</AppButton>
          <AppButton variant="primary" :loading="store.creating" :disabled="!formName.trim()" @click="onCreate">{{ t('common.confirm') }}</AppButton>
        </div>
      </div>
    </div>

    <AppConfirmDialog
      :open="deleteId !== null"
      :title="t('strategy.deleteTitle')"
      :description="t('strategy.deleteDesc')"
      :confirm-text="t('common.confirm')"
      danger
      @confirm="() => { if (deleteId) store.remove(deleteId); deleteId = null }"
      @cancel="deleteId = null"
    />
  </div>
</template>

<style scoped>
.strategy-page{ max-width:1200px; margin:0 auto; padding: var(--space-8) var(--space-6) var(--space-12); }
.page-head{ display:flex; align-items:flex-start; justify-content:space-between; gap: var(--space-4); margin-bottom: var(--space-6); }
.title{ font-size: var(--text-h1); font-weight:700; margin:0 0 var(--space-2); }
.desc{ font-size: var(--text-body); color: var(--color-text-secondary); margin:0; max-width:520px; }
.stat-row{ display:grid; grid-template-columns: repeat(3,1fr); gap: var(--space-3); margin-bottom: var(--space-6); }
.stat-card{ padding: var(--space-4); display:flex; flex-direction:column; gap:4px; }
.stat-label{ font-size: var(--text-caption); color: var(--color-text-muted); }
.stat-value{ font-size: var(--text-h2); font-weight:700; }
.up{ color: var(--color-positive); }
.down{ color: var(--color-negative); }
.muted{ color: var(--color-text-muted); }
.strat-grid{ display:grid; grid-template-columns: repeat(auto-fill, minmax(320px,1fr)); gap: var(--space-3); padding: var(--space-3); }
.strat-card{ background: var(--color-surface); border:1px solid var(--color-border); border-radius: var(--radius-panel); padding: var(--space-4); display:flex; flex-direction:column; gap: var(--space-3); }
.strat-head{ display:flex; align-items:center; gap: var(--space-3); }
.strat-icon{ width:36px; height:36px; border-radius: var(--radius-field); background: var(--color-brand-soft); color: var(--color-brand); display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.strat-meta{ flex:1; min-width:0; }
.strat-name{ margin:0; font-size: var(--text-body); font-weight:700; }
.strat-sub{ margin:2px 0 0; font-size: var(--text-caption); color: var(--color-text-muted); }
.apr-badge{ padding:2px var(--space-2); border-radius: var(--radius-chip); background: var(--color-brand-soft); color: var(--color-brand); font-weight:700; font-size: var(--text-caption); }
.strat-desc{ margin:0; font-size: var(--text-sm); color: var(--color-text-secondary); }
.strat-foot{ display:flex; align-items:center; justify-content:space-between; }
.profit{ font-weight:700; font-size: var(--text-body); }
.foot-actions{ display:flex; gap:6px; }
.icon-btn{ width:28px; height:28px; border:1px solid var(--color-border); background:transparent; border-radius: var(--radius-control); color: var(--color-text-secondary); display:flex; align-items:center; justify-content:center; cursor:pointer; }
.icon-btn:hover{ color: var(--color-text-primary); background: var(--color-surface-hover); }
.icon-btn.danger:hover{ color: var(--color-negative); border-color: var(--color-negative); }
.modal-mask{ position:fixed; inset:0; background: var(--overlay-backdrop); display:flex; align-items:center; justify-content:center; z-index: var(--z-modal); padding: var(--space-4); }
.modal-card{ width:min(480px,100%); background: var(--color-surface-modal); border:1px solid var(--color-border-strong); border-radius: var(--radius-modal); padding: var(--space-6); display:flex; flex-direction:column; gap: var(--space-4); box-shadow: var(--shadow-3); }
.modal-title{ margin:0; font-size: var(--text-h2); font-weight:700; }
.type-seg{ display:grid; grid-template-columns: repeat(3,1fr); gap: var(--space-2); }
.type-btn{ display:flex; flex-direction:column; align-items:center; gap:6px; padding: var(--space-3); border:1px solid var(--color-border-strong); background: transparent; border-radius: var(--radius-field); color: var(--color-text-secondary); font-size: var(--text-caption); font-weight:600; cursor:pointer; }
.type-btn.active{ border-color: var(--color-brand); color: var(--color-brand); background: var(--color-brand-soft); }
.modal-actions{ display:flex; justify-content:flex-end; gap: var(--space-2); }
@media(max-width:700px){ .strategy-page{ padding: var(--space-6) var(--space-4); } .stat-row{ grid-template-columns:1fr; } }
</style>
