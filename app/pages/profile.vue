<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { useProfileStore } from '@/stores/profile'
import { useAccountStore } from '@/stores/account'
import { useToastStore } from '@/stores/toast'
import { getAllTickers } from '@/api/trading'
import { formatAmount, formatPrice, formatTime } from '@/utils/format'
import AppButton from '@/components/ui/AppButton.vue'
import AppEmpty from '@/components/common/AppEmpty.vue'
import AppError from '@/components/common/AppError.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppPanel from '@/components/ui/AppPanel.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import AppTabs from '@/components/ui/AppTabs.vue'
import { getCurrentUser } from '@/api/profile'
import { ArrowRight, Inbox, Wallet as WalletIcon, LogOut, Copy } from '@lucide/vue'
import CoinIcon from '@/components/common/CoinIcon.vue'
import type { MarketTicker } from '@/types/market'

definePageMeta({ title: 'Profile', middleware: 'auth', requiresAuth: true })

const { t, te } = useI18n()
function dictText(namespace: string, raw: string): string {
  const key = `${namespace}.${raw}`
  return te(key) ? t(key) : raw
}
const localePath = useLocalePath()
const auth = useAuthStore()
const profile = useProfileStore()
const account = useAccountStore()
const { apiKeys, activities, loadingActivities, labels, loadingLabels, otpSetup, loadingOtp } = storeToRefs(profile)
const { balances } = storeToRefs(account)
const displayName = computed(() => auth.user?.nickname ?? auth.user?.username ?? '--')
const registerTime = computed(() => (auth.user ? formatTime(auth.user.createdAt) : '--'))
const tickers = ref<Map<string, MarketTicker>>(new Map())
const walletLoading = ref(false)
const walletError = ref(false)
async function loadWallet() {
  walletLoading.value = true; walletError.value = false
  try {
    const [, allTickers] = await Promise.all([ account.balances.length > 0 ? Promise.resolve() : account.fetchBalances(), getAllTickers()] as const)
    tickers.value = allTickers
  } catch { walletError.value = true } finally { walletLoading.value = false }
}
function priceOf(asset: string): number | null {
  if (asset === 'USDT') return 1
  return tickers.value.get(`${asset}USDT`)?.lastPrice ?? null
}
interface WalletRow { asset: string; available: number; frozen: number; total: number; usdValue: number | null }
const walletRows = computed<WalletRow[]>(() => balances.value.map((b) => {
  const price = priceOf(b.asset)
  return { ...b, usdValue: price === null ? null : b.total * price }
}).sort((a, b) => (b.usdValue ?? 0) - (a.usdValue ?? 0)))
const valuedRows = computed(() => walletRows.value.filter((r): r is WalletRow & { usdValue: number } => r.usdValue !== null))
const totalUsd = computed(() => valuedRows.value.reduce((sum, r) => sum + r.usdValue, 0))
const btcPrice = computed(() => priceOf('BTC'))
const totalBtc = computed(() => (btcPrice.value && btcPrice.value > 0 ? totalUsd.value / btcPrice.value : null))
const topWalletRows = computed(() => walletRows.value.filter((r) => r.total > 0).slice(0, 5))
const activeTab = ref<'account' | 'security' | 'activity'>('account')
const activityTopic = ref<'all' | 'session' | 'password' | 'otp'>('all')
const activityTopicTabs = computed(() => [
  { key: 'all', label: t('profile.activityTopicAll') },
  { key: 'session', label: t('profile.activityTopicSession') },
  { key: 'password', label: t('profile.activityTopicPassword') },
  { key: 'otp', label: t('profile.activityTopicOtp') },
])
const userLoading = ref(false)
const userLoadError = ref(false)
async function loadUser() {
  userLoading.value = true; userLoadError.value = false
  try { auth.user = await getCurrentUser() } catch { userLoadError.value = true } finally { userLoading.value = false }
}
const apiKeysError = ref(false)
async function loadApiKeys() { apiKeysError.value = false; try { await profile.fetchApiKeys() } catch { apiKeysError.value = true } }
const activitiesError = ref(false)
async function loadActivities(topic: 'all' | 'session' | 'password' | 'otp' = 'all') {
  activitiesError.value = false
  try { await profile.fetchActivities(topic) } catch { activitiesError.value = true }
}
async function setActivityTopic(topic: 'all' | 'session' | 'password' | 'otp') { activityTopic.value = topic; await loadActivities(topic) }
const labelsError = ref(false)
async function loadLabels() { labelsError.value = false; try { await profile.fetchLabels() } catch { labelsError.value = true } }
const profileTabs = computed(() => [
  { key: 'account', label: t('profile.account') },
  { key: 'security', label: t('profile.security') },
  { key: 'activity', label: t('profile.activity') },
])
const editingNickname = ref(false)
const nicknameInput = ref('')
function startEditNickname() { nicknameInput.value = auth.user?.nickname ?? ''; editingNickname.value = true }
async function saveNickname() { await auth.updateProfile({ nickname: nicknameInput.value.trim() }); editingNickname.value = false }
const passwordForm = ref({ oldPassword: '', newPassword: '', confirmPassword: '' })
const changingPassword = ref(false)
async function submitChangePassword() {
  changingPassword.value = true
  try { await auth.updatePassword(passwordForm.value); passwordForm.value = { oldPassword: '', newPassword: '', confirmPassword: '' } } finally { changingPassword.value = false }
}
const createdKey = ref<{ kid: string; secret: string } | null>(null)
async function handleCreateApiKey() { const key = await profile.addApiKey(); if (key?.secret) createdKey.value = { kid: key.kid, secret: key.secret } }
async function copySecret() { if (!createdKey.value) return; try { await navigator.clipboard.writeText(createdKey.value.secret) } catch {} }
async function copyUid() { const uid = auth.user?.id || ''; if (!uid) return; try { await navigator.clipboard.writeText(uid) } catch {} }
const otpPanelOpen = ref(false)
const otpCodeInput = ref('')
const confirmingOtp = ref(false)
const toast = useToastStore()
async function openOtpPanel() {
  otpCodeInput.value = ''
  try { const setup = await profile.prepareOtp(); if (setup) otpPanelOpen.value = true } catch { toast.push(t('common.loadFailed'), 'error') }
}
async function submitOtp() {
  if (!otpCodeInput.value) return
  confirmingOtp.value = true
  try { const ok = await profile.confirmOtp(otpCodeInput.value); if (ok) { otpPanelOpen.value = false; otpCodeInput.value = '' } } finally { confirmingOtp.value = false }
}
onMounted(() => {
  if (!auth.isAuthenticated) return
  void loadUser(); void loadApiKeys(); void loadActivities(); void loadWallet(); void loadLabels()
})
</script>

<template>
  <div class="profile-page">
    <div class="page-head">
      <div>
        <h1 class="title">{{ t('profile.title') }}</h1>
        <p class="desc">{{ t('profile.desc') }}</p>
      </div>
    </div>

    <div class="hero">
      <div class="hero-ghost mono" aria-hidden="true">{{ (auth.user?.id || 'ID5BF432623F').slice(-8).toUpperCase() }}</div>
      <div class="hero-main">
        <div class="hero-identity">
          <div class="avatar">{{ displayName.slice(0,1).toUpperCase() }}</div>
          <div class="identity">
            <div class="name">{{ displayName }}</div>
            <div class="meta mono">{{ auth.user?.email ?? '--' }}</div>
            <div class="verify"><span class="dot"></span> {{ t('profile.verified', { level: auth.user?.level ?? 0 }) }}</div>
          </div>
        </div>
        <div class="hero-assets">
          <div class="asset-label">{{ t('profile.totalEstValue') }}</div>
          <div class="asset-value">${{ formatPrice(totalUsd, 2) }}</div>
          <div class="asset-sub mono">≈ {{ formatAmount(totalBtc, 6) }} BTC</div>
          <div class="asset-bar"><span v-for="r in topWalletRows" :key="r.asset" class="seg" :style="{ width: `${(r.usdValue||0)/Math.max(1,totalUsd)*100}%` }"></span></div>
          <div class="asset-tickers">
            <span v-for="r in topWalletRows" :key="r.asset" class="ticker mono"><CoinIcon :asset="r.asset" :size="14" /> {{ r.asset }} · {{ formatAmount(r.total,2) }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="tabs">
      <button v-for="tab in profileTabs" :key="tab.key" class="tab" :class="{ active: activeTab===tab.key }" @click="activeTab=tab.key as any">{{ tab.label }}</button>
    </div>

    <div v-if="activeTab==='account'" class="grid" data-testid="profile-account">
      <div class="card">
        <div class="card-head"><h3>{{ t('profile.account') }}</h3></div>
        <div v-if="userLoading" class="card-body"><AppSkeleton v-for="n in 5" :key="n" variant="text" width="100%"/></div>
        <AppError v-else-if="userLoadError" :text="t('common.loadFailed')" @retry="loadUser"/>
        <div v-else class="list">
          <div class="row"><span class="k">{{ t('profile.email') }}</span><span class="v mono">{{ auth.user?.email ?? '--' }}</span></div>
          <div class="row"><span class="k">{{ t('profile.uid') }}</span><span class="v mono">{{ auth.user?.id || '—' }} <button class="mini" @click="copyUid()"><Copy :size="12"/></button></span></div>
          <div class="row"><span class="k">{{ t('profile.nickname') }}</span><span class="v"><template v-if="!editingNickname">{{ displayName }} <button class="mini-text" @click="startEditNickname">{{ t('profile.edit') }}</button></template><template v-else><AppInput v-model="nicknameInput" size="sm" class="w-160"/><AppButton size="sm" @click="saveNickname">{{ t('profile.save') }}</AppButton></template></span></div>
          <div class="row"><span class="k">{{ t('profile.registerTime') }}</span><span class="v mono">{{ registerTime }}</span></div>
          <div class="row"><span class="k">{{ t('profile.labels') }}</span>
            <span class="v">
              <span v-if="loadingLabels"><AppSkeleton width="80px"/></span>
              <span v-else-if="labels.length" class="tags"><span v-for="l in labels" :key="l.key" class="tag">{{ l.key }} · {{ l.value }}</span></span>
              <span v-else class="muted">--</span>
            </span>
          </div>
        </div>
        <div class="card-foot"><button class="logout" @click="auth.logout()"><LogOut :size="14"/> {{ t('profile.logout') }}</button></div>
      </div>

      <div class="card">
        <div class="card-head"><h3>{{ t('profile.overview') }}</h3><button class="link" @click="navigateTo(localePath('/assets'))">{{ t('profile.viewAllAssets') }} <ArrowRight :size="12"/></button></div>
        <div v-if="walletLoading" class="card-body"><AppSkeleton width="60%"/><AppSkeleton v-for="n in 4" :key="n" width="100%"/></div>
        <AppError v-else-if="walletError" :text="t('common.loadFailed')" @retry="loadWallet"/>
        <div v-else class="holdings">
          <div v-if="!topWalletRows.length" class="empty"><WalletIcon :size="20"/><span>{{ t('profile.walletEmpty') }}</span></div>
          <div v-for="r in topWalletRows" :key="r.asset" class="holding">
            <span class="sym"><CoinIcon :asset="r.asset" :size="16" /> {{ r.asset }}</span>
            <span class="mono">{{ formatAmount(r.available,4) }}</span>
            <span class="mono muted">${{ r.usdValue!==null ? formatPrice(r.usdValue,2) : '--' }}</span>
          </div>
        </div>
      </div>
    </div>

    <template v-if="activeTab==='security'">
      <div class="sec-grid" data-testid="profile-security">
        <AppPanel class="card"><div class="card-head"><h3>{{ t('profile.otp') }}</h3></div>
          <div v-if="otpPanelOpen" class="card-body">
            <p class="muted">{{ t('profile.otpScanHint') }}</p>
            <div class="qr"><img v-if="otpSetup?.barcode" :src="otpSetup.barcode" class="qr-img"/><AppSkeleton v-else width="160" height="160"/></div>
            <AppInput v-model="otpCodeInput" :label="t('profile.otpCode')" maxlength="6"/><div class="row-end"><AppButton variant="ghost" size="sm" @click="otpPanelOpen=false">{{ t('common.cancel') }}</AppButton><AppButton variant="primary" size="sm" :loading="confirmingOtp" @click="submitOtp">{{ t('common.confirm') }}</AppButton></div>
          </div>
          <div v-else class="card-body"><AppButton variant="secondary" :loading="loadingOtp" @click="openOtpPanel">{{ t('profile.enableOtpBtn') }}</AppButton></div>
        </AppPanel>
        <AppPanel class="card"><h3 class="card-title">{{ t('profile.changePassword') }}</h3><div class="stack"><AppInput v-model="passwordForm.oldPassword" type="password" :label="t('profile.oldPassword')"/><AppInput v-model="passwordForm.newPassword" type="password" :label="t('profile.newPassword')"/><AppInput v-model="passwordForm.confirmPassword" type="password" :label="t('profile.confirmPassword')"/><AppButton variant="primary" :loading="changingPassword" @click="submitChangePassword">{{ t('profile.confirmChange') }}</AppButton></div></AppPanel>
      </div>
      <AppPanel class="card" data-testid="profile-api-keys"><div class="card-head"><h3>{{ t('profile.apiKeys') }}</h3><AppButton size="sm" @click="handleCreateApiKey">{{ t('profile.createApiKey') }}</AppButton></div>
        <div v-if="createdKey" class="secret"><span class="mono">{{ createdKey.kid }}</span><span class="mono sec">{{ createdKey.secret }}</span><button class="mini" @click="copySecret"><Copy :size="14"/></button></div>
        <ul v-if="apiKeys.length" class="keys" data-testid="api-key-list"><li v-for="k in apiKeys" :key="k.id" class="key"><span class="mono">{{ k.kid }}</span><span class="muted">{{ k.algorithm }} · {{ formatTime(k.createdAt) }}</span><AppButton variant="danger" size="sm" @click="profile.removeApiKey(k.id)">{{ t('profile.delete') }}</AppButton></li></ul>
        <AppEmpty v-else :text="t('profile.noApiKeys')" :icon="Inbox"/>
      </AppPanel>
    </template>

    <AppPanel v-if="activeTab==='activity'" class="card" data-testid="profile-activity">
      <div class="card-head"><h3>{{ t('profile.activity') }}</h3><AppTabs size="sm" :tabs="activityTopicTabs" :model-value="activityTopic" @update:model-value="setActivityTopic($event as any)"/></div>
      <div v-if="loadingActivities" class="card-body"><AppSkeleton v-for="n in 4" :key="n" width="100%"/></div>
      <ul v-else-if="activities.length" class="activity">
        <li v-for="a in activities" :key="a.id" class="activity-row">
          <span class="topic">{{ dictText('profile.activityTopic', a.topic) }}</span>
          <span class="meta mono">{{ a.ip ?? '--' }} · {{ formatTime(a.createdAt) }}</span>
          <span class="badge" :class="a.result==='success'?'ok':'fail'">{{ a.result }}</span>
        </li>
      </ul>
      <AppEmpty v-else :text="t('profile.noActivity')" :icon="Inbox"/>
    </AppPanel>
  </div>
</template>

<style scoped>
.profile-page{ max-width:1120px; margin:0 auto; padding:32px 24px 48px; }
.page-head{ display:flex; justify-content:space-between; align-items:end; margin-bottom:20px; }
.title{ margin:0; font-size:28px; font-weight:700; letter-spacing:-0.02em; line-height:1; }
.desc{ margin:6px 0 0; font-size:14px; color:var(--color-text-secondary); }
.head-uid{ font-size:12px; color:var(--color-text-muted); }

.hero{
  position:relative; overflow:hidden; background: var(--color-surface); border:1px solid var(--color-border); border-radius:16px; padding:28px; margin-bottom:20px;
}
.hero-ghost{ position:absolute; right:12px; top:10px; font-size:56px; font-weight:800; letter-spacing:0.06em; color: transparent; -webkit-text-stroke: 1px rgba(255,255,255,0.07); pointer-events:none; }
.hero-main{ position:relative; display:grid; grid-template-columns: 1.15fr 0.85fr; gap:28px; align-items:center; }
.hero-identity{ display:flex; gap:16px; align-items:center; }
.avatar{ width:56px; height:56px; border-radius:50%; background: #fff; color:#000; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:20px; flex:0 0 auto; }
.identity{ display:flex; flex-direction:column; gap:4px; }
.name{ font-size:16px; font-weight:600; }
.meta{ font-size:12px; color:var(--color-text-secondary); display:flex; gap:8px; flex-wrap:wrap; }
.meta .sep{ opacity:0.3; }
.verify{ display:inline-flex; align-items:center; gap:6px; font-size:12px; color:var(--color-positive); }
.verify .dot{ width:6px; height:6px; border-radius:50%; background: var(--color-positive); }
.hero-assets{ background: var(--color-bg); border:1px solid var(--color-border); border-radius:12px; padding:16px; }
.asset-label{ font-size:12px; color:var(--color-text-secondary); margin-bottom:8px; }
.asset-value{ font-size:26px; font-weight:700; letter-spacing:-0.02em; line-height:1; margin-bottom:4px; }
.asset-sub{ font-size:12px; color:var(--color-text-muted); margin-bottom:12px; }
.asset-bar{ height:4px; background: var(--color-border); border-radius:999px; overflow:hidden; display:flex; margin-bottom:12px; }
.seg{ height:100%; background: var(--color-text-primary); }
.seg:nth-child(1){ background:#fff; } .seg:nth-child(2){ background:var(--color-text-muted); } .seg:nth-child(3){ background:var(--color-border-strong); }
.asset-tickers{ display:flex; gap:8px; flex-wrap:wrap; }
.ticker{ font-size:11px; padding:4px 8px; border-radius:999px; background: var(--color-surface); border:1px solid var(--color-border); color:var(--color-text-secondary); }

.tabs{ display:flex; gap:20px; border-bottom:1px solid var(--color-border); margin-bottom:20px; }
.tab{ background:none; border:none; padding:12px 2px; font-size:14px; color:var(--color-text-muted); cursor:pointer; border-bottom:2px solid transparent; margin-bottom:-1px; }
.tab.active{ color:var(--color-text-primary); border-bottom-color:var(--color-text-primary); }

.grid{ display:grid; grid-template-columns: 1.05fr 0.95fr; gap:20px; }
.card{ background: var(--color-surface); border:1px solid var(--color-border); border-radius:12px; overflow:hidden; }
.card-head{ display:flex; justify-content:space-between; align-items:center; padding:16px 20px; border-bottom:1px solid var(--color-border); }
.card-head h3{ margin:0; font-size:14px; font-weight:600; }
.card-body{ padding:20px; }
.list{ display:flex; flex-direction:column; }
.row{ display:flex; justify-content:space-between; align-items:center; padding:14px 20px; border-bottom:1px solid var(--color-border); font-size:13px; }
.row:last-child{ border-bottom:none; }
.k{ color:var(--color-text-secondary); }
.v{ color:var(--color-text-primary); display:flex; gap:8px; align-items:center; }
.v.mono{ font-family:var(--font-mono); font-size:13px; }
.mini{ width:22px; height:22px; display:inline-flex; align-items:center; justify-content:center; border:1px solid var(--color-border); border-radius:6px; background:none; cursor:pointer; }
.mini-text{ background:none; border:1px solid var(--color-border); border-radius:6px; padding:4px 8px; font-size:12px; cursor:pointer; }
.w-160{ width:160px; }
.tag{ padding:4px 8px; border-radius:6px; font-size:12px; border:1px solid var(--color-border); background: var(--color-surface-input); }
.holdings{ display:flex; flex-direction:column; }
.holding{ display:grid; grid-template-columns: 1fr 1fr 1fr; gap:12px; padding:12px 20px; border-bottom:1px solid var(--color-border); font-size:13px; }
.holding:last-child{ border-bottom:none; }
.sym{ font-weight:600; }
.muted{ color:var(--color-text-muted); }
.empty{ display:flex; gap:8px; align-items:center; justify-content:center; padding:32px; color:var(--color-text-muted); }
.sec-grid{ display:grid; grid-template-columns:1fr 1fr; gap:20px; margin-bottom:20px; }
.stack{ display:flex; flex-direction:column; gap:12px; padding:20px; }
.secret{ color:var(--color-warning); word-break:break-all; }
.keys{ list-style:none; margin:0; padding:0; }
.key{ display:flex; justify-content:space-between; align-items:center; padding:12px 20px; border-bottom:1px solid var(--color-border); }
.activity{ list-style:none; margin:0; padding:0; }
.activity-row{ display:flex; justify-content:space-between; align-items:center; padding:14px 20px; border-bottom:1px solid var(--color-border); }
.topic{ font-weight:500; }
.meta{ font-size:12px; color:var(--color-text-muted); }
.badge{ padding:2px 6px; border-radius:4px; font-size:11px; }
.badge.ok{ background: rgba(255,255,255,0.08); color:var(--color-text-secondary); border:1px solid var(--color-border); }
.badge.fail{ background: var(--color-negative-soft); color:var(--color-negative); }
.qr{ display:flex; justify-content:center; padding:16px; }
.qr-img{ width:160px; height:160px; border-radius:8px; }
.row-end{ display:flex; gap:8px; justify-content:flex-end; margin-top:12px; }
@media (max-width: 900px){
  .hero-main{ grid-template-columns:1fr; }
  .grid{ grid-template-columns:1fr; }
  .sec-grid{ grid-template-columns:1fr; }
  .hero-ghost{ font-size:40px; }
}
</style>
