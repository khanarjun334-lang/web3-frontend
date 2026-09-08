<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { getCurveMarkets } from '@/api/launchpad'
import type { CurveMarket } from '@/types/launchpad'
import AppButton from '@/components/ui/AppButton.vue'
import AppPanel from '@/components/ui/AppPanel.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import { formatCompact, formatPrice } from '@/utils/format'
import { priceDigitsForDisplay } from '@/utils/precision'
import { ArrowRight, Plus } from '@lucide/vue'

definePageMeta({ title: 'Launchpad' })

const { t } = useI18n()
const localePath = useLocalePath()

const markets = ref<CurveMarket[]>([])
const loading = ref(true)
const loadError = ref(false)
let pollTimer: ReturnType<typeof setInterval> | null = null

/** price_raw / price_scale → 实际 SOL 价格 */
function price(m: CurveMarket): number {
  const scale = m.price_scale || 1_000_000_000
  return Number(m.price_raw) / scale
}

function gradPct(m: CurveMarket): number {
  return Math.min(100, Math.round(Number(m.graduation_progress || '0') * 1000) / 10)
}

function graduated(m: CurveMarket): boolean {
  return m.state === 'GraduationPending' || m.state === 'Migrated' || !!m.orderbook_market_id
}

function stateBadge(m: CurveMarket): { key: string; cls: string } {
  if (graduated(m)) return { key: t('launchpad.graduated'), cls: 'badge-grad' }
  if (m.stale) return { key: t('launchpad.stale'), cls: 'badge-stale' }
  if (m.tradable) return { key: t('launchpad.trading'), cls: 'badge-live' }
  return { key: m.state, cls: 'badge-stale' }
}

async function load() {
  try {
    markets.value = await getCurveMarkets()
    loadError.value = false
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void load()
  pollTimer = setInterval(() => {
    if (typeof document !== 'undefined' && document.hidden) return
    void load()
  }, 10_000)
})
onBeforeUnmount(() => { if (pollTimer) clearInterval(pollTimer) })
</script>

<template>
  <div class="launchpad-page">
    <div class="page-head">
      <div>
        <h1 class="title">{{ t('launchpad.title') }}</h1>
        <p class="desc">{{ t('launchpad.desc') }}</p>
      </div>
      <AppButton variant="primary" size="md" @click="navigateTo(localePath('/launchpad/create'))">
        <Plus :size="16" style="margin-right:4px" />{{ t('launchpad.createToken') }}
      </AppButton>
    </div>

    <AppPanel flush>
      <div v-if="loading && markets.length === 0" class="skeleton">
        <AppSkeleton v-for="n in 4" :key="n" variant="rect" width="100%" height="72px" />
      </div>

      <div v-else-if="loadError && markets.length === 0" class="empty">
        <p>{{ t('common.loadFailed') }}</p>
        <AppButton variant="secondary" size="sm" @click="load">{{ t('common.retry') }}</AppButton>
      </div>

      <div v-else-if="markets.length === 0" class="empty">
        <p>{{ t('launchpad.emptyMarkets') }}</p>
      </div>

      <table v-else class="lp-table">
        <thead>
          <tr>
            <th>{{ t('launchpad.colToken') }}</th>
            <th class="num">{{ t('launchpad.colPrice') }}(SOL)</th>
            <th class="num">{{ t('launchpad.colVolume') }}</th>
            <th class="col-grad">{{ t('launchpad.colGraduation') }}</th>
            <th>{{ t('launchpad.colState') }}</th>
            <th class="num">{{ t('assets.action') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="m in markets" :key="m.market_id">
            <td>
              <NuxtLink :to="localePath(`/launchpad/${m.market_id}`)" class="token-cell">
                <span class="token-symbol">{{ m.symbol || m.token_id?.toUpperCase() }}</span>
                <span class="token-id mono">{{ m.market_id }}</span>
              </NuxtLink>
            </td>
            <td class="num mono">{{ formatPrice(price(m), priceDigitsForDisplay(price(m))) }}</td>
            <td class="num mono">{{ formatCompact(Number(m.volume_24h_quote_raw || '0') / 1e9) }} SOL</td>
            <td class="col-grad">
              <div class="grad-wrap">
                <div class="grad-bar"><span class="grad-fill" :style="{ width: gradPct(m) + '%' }"></span></div>
                <span class="grad-pct mono">{{ gradPct(m) }}%</span>
              </div>
            </td>
            <td>
              <span class="badge" :class="stateBadge(m).cls">{{ stateBadge(m).key }}</span>
            </td>
            <td class="num">
              <NuxtLink :to="localePath(`/launchpad/${m.market_id}`)" class="trade-link">
                {{ graduated(m) ? t('launchpad.view') : t('launchpad.trade') }} <ArrowRight :size="12" />
              </NuxtLink>
            </td>
          </tr>
        </tbody>
      </table>
    </AppPanel>

    <p class="disclaimer">{{ t('launchpad.disclaimer') }}</p>
  </div>
</template>

<style scoped>
.launchpad-page{ max-width:1120px; margin:0 auto; padding:48px 24px 64px; }
.page-head{ display:flex; justify-content:space-between; align-items:flex-end; margin-bottom:28px; }
.title{ font-family:var(--font-display); font-size:clamp(28px,3.4vw,40px); font-weight:800; font-style:italic; letter-spacing:-0.02em; margin:0 0 8px; color:#FFF; }
.desc{ color:var(--color-text-secondary); margin:0; }
.skeleton{ display:flex; flex-direction:column; gap:12px; padding:16px; }
.empty{ padding:48px 16px; text-align:center; color:var(--color-text-secondary); display:flex; flex-direction:column; gap:12px; align-items:center; }

.lp-table{ width:100%; border-collapse:collapse; font-size:13px; }
.lp-table th{
  text-align:left; font-weight:500; font-size:11px; letter-spacing:0.06em; text-transform:uppercase;
  color:var(--color-text-muted); padding:12px 16px; border-bottom:1px solid var(--color-border); white-space:nowrap;
}
.lp-table td{ padding:14px 16px; border-bottom:1px solid var(--color-border); vertical-align:middle; }
.lp-table tbody tr:hover{ background:var(--color-surface-hover); }
.num{ text-align:right; }
.col-grad{ width:180px; }

.token-cell{ display:flex; flex-direction:column; gap:2px; text-decoration:none; color:var(--color-text-primary); }
.token-symbol{ font-weight:700; font-size:14px; }
.token-id{ font-size:11px; color:var(--color-text-muted); }
.mono{ font-family:var(--font-mono); font-variant-numeric:tabular-nums; }

.grad-wrap{ display:flex; align-items:center; gap:8px; }
.grad-bar{ flex:1; height:5px; border-radius:999px; background:rgba(255,255,255,0.08); overflow:hidden; }
.grad-fill{ display:block; height:100%; border-radius:999px; background:linear-gradient(90deg, #17d4a2, #2ce2b2); }
.grad-pct{ font-size:11px; color:var(--color-text-secondary); min-width:44px; text-align:right; }

.badge{ padding:3px 10px; border-radius:999px; font-size:11px; font-weight:600; white-space:nowrap; }
.badge-live{ color:var(--color-positive); background:var(--color-positive-soft); }
.badge-grad{ color:#E8B64C; background:rgba(232,182,76,0.13); }
.badge-stale{ color:var(--color-text-muted); background:var(--color-surface-input); }

.trade-link{ display:inline-flex; align-items:center; gap:4px; color:var(--color-brand); font-weight:600; font-size:12px; text-decoration:none; }
.disclaimer{ margin:20px 4px 0; font-size:11px; line-height:1.6; color:var(--color-text-muted); }
</style>
