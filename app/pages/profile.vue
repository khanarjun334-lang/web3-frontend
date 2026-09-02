<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { useProfileStore } from '@/stores/profile'
import { useAccountStore } from '@/stores/account'
import { useToastStore } from '@/stores/toast'
import { getAllTickers } from '@/api/trading'
import { formatAmount, formatPrice, formatTime } from '@/utils/format'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppEmpty from '@/components/common/AppEmpty.vue'
import AppError from '@/components/common/AppError.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppPanel from '@/components/ui/AppPanel.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import AppTabs from '@/components/ui/AppTabs.vue'
import PriceDisplay from '@/components/trading/PriceDisplay.vue'
import { getCurrentUser } from '@/api/profile'
import { ArrowRight, Inbox, Wallet as WalletIcon, Shield, Activity, User, Key, LogOut, Copy, Sparkles } from '@lucide/vue'
import type { MarketTicker } from '@/types/market'

definePageMeta({ title: 'Profile' })

const { t, te } = useI18n()
function dictText(namespace: string, raw: string): string {
  const key = `${namespace}.${raw}`
  return te(key) ? t(key) : raw
}
const localePath = useLocalePath()
const auth = useAuthStore()
const authModal = useAuthModal()
const profile = useProfileStore()
const account = useAccountStore()
const { apiKeys, activities, loadingActivities, labels, loadingLabels, otpSetup, loadingOtp } = storeToRefs(profile)
const { balances } = storeToRefs(account)
const displayName = computed(() => auth.user?.nickname ?? auth.user?.username ?? '--')
const registerTime = computed(() => (auth.user ? formatTime(auth.user.createdAt) : '--'))
const isPendingActivation = computed(() => auth.user?.state === 'pending')
const stateLabel = computed(() => {
  if (!auth.user?.state) return '--'
  return isPendingActivation.value ? t('profile.statePending') : t('profile.stateActive')
})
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
const memberLevelsError = ref(false)
async function loadMemberLevels() { memberLevelsError.value = false; try { await profile.fetchMemberLevels() } catch { memberLevelsError.value = true } }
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
  void loadUser(); void loadApiKeys(); void loadActivities(); void loadWallet(); void loadLabels(); void loadMemberLevels()
})
</script>

<template>
  <div class="profile-page">
    <!-- Vault hero — thesis: your ledger -->
    <div class="vault-hero">
      <div class="hero-grid" aria-hidden="true"></div>
      <div class="hero-inner">
        <div class="hero-left">
          <p class="eyebrow"><span class="eyebrow-dot"></span> ACCOUNT VAULT — LEDGER NO. {{ auth.user?.id?.slice(-6).toUpperCase() ?? '—' }}</p>
          <h1 class="hero-title">{{ t('profile.title') }}</h1>
          <p class="hero-desc">Your trading identity, balances and security — one ledger, instantly verifiable.</p>
          <div class="hero-meta">
            <span class="meta-item"><User :size="12"/> {{ displayName }}</span>
            <span class="meta-dot">·</span>
            <span class="meta-item mono">UID {{ auth.user?.id || '—' }}</span>
            <AppBadge :variant="isPendingActivation ? 'warning' : 'positive'" size="sm" class="hero-badge">{{ stateLabel }}</AppBadge>
          </div>
        </div>
        <div class="hero-right">
          <div class="vault-card">
            <div class="vault-edge"></div>
            <div class="vault-top">
              <span class="vault-label">Total Estimated Value</span>
              <span class="vault-sub">— aggregated across spot wallets</span>
            </div>
            <div class="vault-amount">
              <PriceDisplay :value="totalUsd" :digits="2" size="lg" class="vault-price" />
              <span class="vault-btc mono">≈ {{ formatAmount(totalBtc, 6) }} BTC</span>
            </div>
            <div class="vault-bar">
              <span v-for="(r,i) in topWalletRows" :key="r.asset" class="bar-seg" :style="{ width: `${Math.max(8, (r.usdValue||0)/Math.max(1,totalUsd)*100)}%`, background: ['var(--color-brand)','var(--color-positive)','var(--color-info)','var(--color-warning)','var(--color-text-muted)'][i%5] }"></span>
            </div>
            <div class="vault-assets">
              <span v-for="r in topWalletRows" :key="r.asset" class="asset-chip mono">{{ r.asset }} {{ formatAmount(r.total,2) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-if="auth.isAuthenticated" class="profile-layout">
      <div class="vault-nav">
        <button v-for="tab in profileTabs" :key="tab.key" class="nav-item" :class="{ active: activeTab===tab.key }" @click="activeTab=tab.key as any">
          <span class="nav-label">{{ tab.label }}</span>
          <span v-if="activeTab===tab.key" class="nav-ink"></span>
        </button>
        <div class="nav-ledger" aria-hidden="true"></div>
      </div>

      <div v-if="activeTab === 'account'" class="account-vault">
        <div class="vault-panel passport">
          <div class="panel-head">
            <h3><User :size="14"/> Identity Passport</h3>
            <span class="head-note mono">LEDGER VERIFIED</span>
          </div>
          <div v-if="userLoading" class="skeleton"><AppSkeleton v-for="n in 5" :key="n" variant="text" width="100%"/></div>
          <AppError v-else-if="userLoadError" :text="t('common.loadFailed')" @retry="loadUser"/>
          <template v-else>
            <div class="passport-main">
              <div class="avatar-wrap">
                <div class="avatar-ring"></div>
                <div class="avatar">{{ displayName.slice(0,1).toUpperCase() }}</div>
                <div class="avatar-holo"></div>
              </div>
              <div class="passport-info">
                <div class="passport-name">{{ displayName }}</div>
                <div class="passport-uid mono">{{ auth.user?.id || '—' }}</div>
                <div v-if="isPendingActivation" class="activate-banner">{{ t('profile.activateBanner') }}</div>
              </div>
            </div>
            <div class="ledger-list">
              <div class="ledger-row"><span class="l-label">{{ t('profile.email') }}</span><span class="l-value mono">{{ auth.user?.email ?? '--' }}</span></div>
              <div class="ledger-row"><span class="l-label">{{ t('profile.uid') }}</span><span class="l-value mono"><span class="uid-big">{{ (auth.user?.id || '—').slice(0,8).toUpperCase() }}</span> {{ auth.user?.id?.slice(-6) ?? '' }} <button class="icon-mini" @click="navigator.clipboard.writeText(auth.user?.id||'')"><Copy :size="12"/></button></span></div>
              <div class="ledger-row"><span class="l-label">{{ t('profile.nickname') }}</span>
                <span class="l-value">
                  <template v-if="!editingNickname">{{ displayName }} <button class="text-btn" @click="startEditNickname">{{ t('profile.edit') }}</button></template>
                  <template v-else><AppInput v-model="nicknameInput" size="sm" class="nick-input"/><AppButton variant="primary" size="sm" @click="saveNickname">{{ t('profile.save') }}</AppButton></template>
                </span>
              </div>
              <div class="ledger-row"><span class="l-label">{{ t('profile.level') }}</span><span class="l-value"><span class="level-badge">Lv.{{ auth.user?.level ?? 0 }}</span></span></div>
              <div class="ledger-row"><span class="l-label">{{ t('profile.labels') }}</span>
                <span class="l-value">
                  <span v-if="loadingLabels"><AppSkeleton variant="text" width="100px"/></span>
                  <span v-else-if="labels.length" class="label-stack">
                    <span v-for="l in labels" :key="l.key" class="label-chip" :class="l.value==='verified'?'ok':'muted'">{{ l.key }} · {{ l.value }}</span>
                  </span>
                  <span v-else class="muted">--</span>
                </span>
              </div>
              <div class="ledger-row"><span class="l-label">{{ t('profile.registerTime') }}</span><span class="l-value mono">{{ registerTime }}</span></div>
            </div>
            <button class="logout-ledger" @click="auth.logout()"><LogOut :size="14"/> {{ t('profile.logout') }}</button>
          </template>
        </div>

        <div class="vault-panel assets-tapestry">
          <div class="panel-head"><h3><WalletIcon :size="14"/> {{ t('profile.walletTitle') }}</h3><button class="link-btn" @click="navigateTo(localePath('/assets'))">{{ t('profile.viewAllAssets') }} <ArrowRight :size="12"/></button></div>
          <div v-if="walletLoading" class="skeleton"><AppSkeleton variant="text" width="60%" height="28px"/><AppSkeleton v-for="n in 4" :key="n" variant="text" width="100%"/></div>
          <AppError v-else-if="walletError" :text="t('common.loadFailed')" @retry="loadWallet"/>
          <template v-else>
            <div v-if="!topWalletRows.length" class="empty-tapestry"><WalletIcon :size="20"/><span>{{ t('profile.walletEmpty') }}</span></div>
            <div v-else class="tapestry">
              <div v-for="r in topWalletRows" :key="r.asset" class="tapestry-row">
                <span class="t-asset mono">{{ r.asset }}</span>
                <span class="t-amount mono">{{ formatAmount(r.available,4) }} <em v-if="r.frozen>0" class="frozen">· {{ formatAmount(r.frozen,4) }} locked</em></span>
                <span class="t-value mono">{{ r.usdValue!==null ? '$'+formatPrice(r.usdValue,2) : '--' }}</span>
              </div>
            </div>
          </template>
        </div>
      </div>

      <template v-if="activeTab === 'security'">
        <div class="security-grid">
          <AppPanel class="vault-panel"><div class="panel-head"><h3><Shield :size="14"/> {{ t('profile.otp') }}</h3></div>
            <div v-if="otpPanelOpen" class="otp-setup">
              <p class="muted-sm">{{ t('profile.otpScanHint') }}</p>
              <div class="qr-wrap"><img v-if="otpSetup?.barcode" :src="otpSetup.barcode" class="qr-img"/><AppSkeleton v-else variant="rect" width="160" height="160"/></div>
              <AppInput v-model="otpCodeInput" :label="t('profile.otpCode')" maxlength="6"/><div class="row-end"><AppButton variant="ghost" size="sm" @click="otpPanelOpen=false">{{ t('common.cancel') }}</AppButton><AppButton variant="primary" size="sm" :loading="confirmingOtp" @click="submitOtp">{{ t('profile.confirmOtp') }}</AppButton></div>
            </div>
            <AppButton v-else variant="secondary" size="sm" :loading="loadingOtp" @click="openOtpPanel">{{ t('profile.enableOtp') }}</AppButton>
          </AppPanel>
          <AppPanel class="vault-panel"><h3 class="panel-title"><Key :size="14"/> {{ t('profile.changePassword') }}</h3>
            <div class="form-stack"><AppInput v-model="passwordForm.oldPassword" type="password" :label="t('profile.oldPassword')"/><AppInput v-model="passwordForm.newPassword" type="password" :label="t('profile.newPassword')"/><AppInput v-model="passwordForm.confirmPassword" type="password" :label="t('profile.confirmPassword')"/><AppButton variant="primary" :loading="changingPassword" @click="submitChangePassword">{{ t('profile.changePassword') }}</AppButton></div>
          </AppPanel>
        </div>
        <AppPanel class="vault-panel"><div class="panel-head"><h3><Key :size="14"/> {{ t('profile.apiKeys') }}</h3><AppButton variant="secondary" size="sm" @click="handleCreateApiKey">{{ t('profile.createApiKey') }}</AppButton></div>
          <div v-if="createdKey" class="secret-vault"><p class="muted-sm">{{ t('profile.apiKeyCreated') }}</p><div class="secret-row"><span class="mono">{{ createdKey.kid }}</span><span class="mono secret">{{ createdKey.secret }}</span><button class="icon-mini" @click="copySecret"><Copy :size="14"/></button></div></div>
          <ul v-if="apiKeys.length" class="key-list"><li v-for="k in apiKeys" :key="k.id" class="key-row"><span class="mono">{{ k.kid }}</span><span class="muted-sm">{{ k.algorithm }} · {{ formatTime(k.createdAt) }}</span><AppButton variant="danger" size="sm" @click="profile.removeApiKey(k.id)">{{ t('profile.delete') }}</AppButton></li></ul>
          <AppEmpty v-else :text="t('profile.noApiKeys')" :icon="Inbox"/>
        </AppPanel>
      </template>

      <AppPanel v-if="activeTab === 'activity'" class="vault-panel">
        <div class="panel-head"><h3><Activity :size="14"/> {{ t('profile.activity') }}</h3><AppTabs size="sm" :tabs="activityTopicTabs" :model-value="activityTopic" @update:model-value="setActivityTopic($event as any)"/></div>
        <div v-if="loadingActivities" class="skeleton"><AppSkeleton v-for="n in 4" :key="n" variant="text" width="100%"/></div>
        <ul v-else-if="activities.length" class="activity-ledger">
          <li v-for="a in activities" :key="a.id" class="ledger-activity">
            <span class="a-topic">{{ dictText('profile.activityTopic', a.topic) }}</span>
            <span class="a-meta mono">{{ a.ip ?? '--' }} · {{ formatTime(a.createdAt) }}</span>
            <AppBadge :variant="a.result==='success'?'positive':'negative'" size="sm">{{ a.result }}</AppBadge>
          </li>
        </ul>
        <AppEmpty v-else :text="t('profile.noActivity')" :icon="Inbox"/>
      </AppPanel>
    </div>

    <AppPanel v-else class="guest-vault">
      <div class="guest-inner"><Sparkles :size="28" class="guest-spark"/><p>{{ t('profile.notLoggedIn') }}</p><div class="guest-actions"><AppButton variant="primary" @click="authModal.open('login')">{{ t('profile.goLogin') }}</AppButton><AppButton variant="secondary" @click="authModal.open('register')">{{ t('profile.registerAccount') }}</AppButton></div></div>
    </AppPanel>
  </div>
</template>

<style scoped>
.profile-page{ max-width: 1120px; margin: 0 auto; padding: var(--space-6) var(--content-pad) var(--space-12); background: var(--color-bg); }
.vault-hero{ position:relative; overflow:hidden; border:1px solid var(--color-border); border-radius: var(--radius-card); background: var(--color-surface); box-shadow: var(--shadow-2), inset 0 1px 0 var(--border-highlight); margin-bottom: var(--space-6); }
.hero-grid{ position:absolute; inset:0; background-image: linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px); background-size: 32px 32px; opacity:0.4; mask-image: radial-gradient(900px 400px at 20% 0%, black, transparent); pointer-events:none; }
.hero-inner{ position:relative; z-index:1; display:grid; grid-template-columns: 1.1fr 0.9fr; gap: var(--space-8); padding: var(--space-8) var(--space-6); align-items:center; }
.eyebrow{ font-size: 10px; letter-spacing:0.14em; text-transform:uppercase; color:var(--color-text-muted); margin:0 0 10px; display:flex; gap:8px; align-items:center; font-weight:600; }
.eyebrow-dot{ width:5px; height:5px; border-radius:50%; background:var(--color-brand); box-shadow:0 0 8px rgba(23,212,162,0.4); }
.hero-title{ font-family:var(--font-display); font-size: clamp(28px,3.2vw,36px); font-weight:700; letter-spacing:-0.03em; line-height:1; margin:0 0 10px; }
.hero-desc{ color:var(--color-text-secondary); font-size:13px; line-height:1.6; margin:0 0 14px; max-width:42ch; }
.hero-meta{ display:flex; gap:8px; align-items:center; font-size:12px; color:var(--color-text-muted); flex-wrap:wrap; }
.meta-item{ display:inline-flex; gap:6px; align-items:center; }
.meta-dot{ opacity:0.4; }
.hero-badge{ margin-left:4px; }
.hero-right{ display:flex; justify-content:flex-end; }
.vault-card{ width:min(100%,380px); background: var(--color-surface); border:1px solid var(--color-border); border-radius:16px; padding:18px; position:relative; overflow:hidden; box-shadow: var(--shadow-2); }
.vault-edge{ position:absolute; left:0; top:0; bottom:0; width:3px; background: linear-gradient(var(--color-brand), transparent); opacity:0.8; }
.vault-top{ display:flex; justify-content:space-between; align-items:baseline; margin-bottom:12px; }
.vault-label{ font-size:10px; letter-spacing:0.1em; text-transform:uppercase; color:var(--color-text-muted); font-weight:700; }
.vault-sub{ font-size:10px; color:var(--color-text-muted); }
.vault-amount{ display:flex; flex-direction:column; gap:4px; margin-bottom:12px; }
.vault-price{ font-family:var(--font-display); font-size:28px; font-weight:700; letter-spacing:-0.02em; }
.vault-btc{ font-size:12px; color:var(--color-text-muted); }
.vault-bar{ height:6px; display:flex; gap:2px; background: var(--color-surface-input); border-radius:999px; overflow:hidden; padding:2px; margin-bottom:10px; }
.bar-seg{ height:100%; border-radius:999px; }
.vault-assets{ display:flex; gap:6px; flex-wrap:wrap; }
.asset-chip{ font-size:10px; padding:4px 8px; border-radius:999px; background: var(--color-surface-input); border:1px solid var(--color-border); color:var(--color-text-secondary); }

.vault-nav{ display:flex; gap:20px; align-items:center; border-bottom:1px solid var(--color-border); margin-bottom:var(--space-6); position:relative; }
.nav-item{ position:relative; background:none; border:none; padding:14px 2px; font-size:13px; font-weight:600; color:var(--color-text-muted); cursor:pointer; }
.nav-item.active{ color:var(--color-text-primary); }
.nav-ink{ position:absolute; left:0; right:0; bottom:-1px; height:2px; background: var(--color-brand); border-radius:999px; }
.nav-ledger{ position:absolute; bottom:-1px; left:0; right:0; height:1px; background: linear-gradient(90deg, var(--color-border), transparent); opacity:0.6; pointer-events:none; }

.account-vault{ display:grid; grid-template-columns: 1.05fr 0.95fr; gap: var(--space-5); align-items:start; }
.vault-panel{ background: var(--color-surface); border:1px solid var(--color-border); border-radius:16px; overflow:hidden; box-shadow: inset 0 1px 0 var(--border-highlight); }
.vault-panel :deep(.panel-body){ padding: var(--space-5); }
.panel-head{ display:flex; justify-content:space-between; align-items:center; padding: var(--space-4) var(--space-5); border-bottom:1px solid var(--color-border); background: linear-gradient(180deg, rgba(255,255,255,0.015), transparent); }
.panel-head h3{ margin:0; font-size:13px; font-weight:700; letter-spacing:-0.01em; display:flex; gap:8px; align-items:center; }
.head-note{ font-size:10px; letter-spacing:0.08em; text-transform:uppercase; color:var(--color-text-muted); }
.passport-main{ display:flex; gap:16px; align-items:center; padding: var(--space-5); border-bottom:1px solid var(--color-border); background: radial-gradient(400px 120px at 20% 0%, rgba(23,212,162,0.06), transparent); }
.avatar-wrap{ position:relative; width:64px; height:64px; flex:0 0 auto; }
.avatar-ring{ position:absolute; inset:-3px; border-radius:50%; border:1px solid var(--color-border-strong); }
.avatar{ position:absolute; inset:0; border-radius:50%; background: var(--color-brand-soft); color:var(--color-brand); display:flex; align-items:center; justify-content:center; font-weight:800; font-size:22px; }
.avatar-holo{ position:absolute; inset:0; border-radius:50%; background: conic-gradient(from 0deg, transparent, rgba(23,212,162,0.18), transparent 60%); mask: radial-gradient(circle, transparent 62%, black 63%); opacity:0.7; animation: spin 8s linear infinite; }
@keyframes spin{ to{ transform:rotate(360deg)}}
.passport-info{ display:flex; flex-direction:column; gap:4px; }
.passport-name{ font-weight:700; font-size:15px; }
.passport-uid{ font-size:11px; color:var(--color-text-muted); }
.activate-banner{ margin-top:6px; padding:8px 10px; background: var(--color-warning-soft); border:1px solid rgba(232,182,76,0.3); border-radius:8px; color:var(--color-warning); font-size:12px; }
.ledger-list{ display:flex; flex-direction:column; }
.ledger-row{ display:flex; justify-content:space-between; align-items:center; padding:14px var(--space-5); border-bottom:1px solid var(--color-border); font-size:13px; }
.ledger-row:last-child{ border-bottom:none; }
.l-label{ color:var(--color-text-muted); font-size:12px; }
.l-value{ color:var(--color-text-primary); font-weight:500; display:flex; gap:8px; align-items:center; }
.l-value.mono{ font-family:var(--font-mono); font-variant-numeric: tabular-nums; }
.uid-big{ font-size:13px; font-weight:700; letter-spacing:0.04em; }
.icon-mini{ width:22px; height:22px; display:inline-flex; align-items:center; justify-content:center; border-radius:6px; border:1px solid var(--color-border); background: var(--color-surface); color:var(--color-text-muted); cursor:pointer; }
.text-btn{ background:none; border:1px solid var(--color-border); border-radius:6px; padding:4px 8px; font-size:12px; color:var(--color-text-secondary); cursor:pointer; }
.nick-input{ width:160px; }
.level-badge{ padding:4px 8px; border-radius:999px; background: var(--color-brand-soft); color:var(--color-brand); font-size:11px; font-weight:700; }
.label-stack{ display:flex; gap:6px; flex-wrap:wrap; justify-content:flex-end; }
.label-chip{ padding:4px 8px; border-radius:999px; font-size:11px; border:1px solid var(--color-border); background: var(--color-surface-input); }
.label-chip.ok{ background: var(--color-positive-soft); color:var(--color-positive); border-color: rgba(33,199,138,0.2); }
.logout-ledger{ margin: var(--space-4) var(--space-5) var(--space-5); align-self:flex-start; display:inline-flex; gap:8px; align-items:center; padding:8px 12px; border-radius:8px; border:1px solid var(--color-border); background: var(--color-surface); color:var(--color-text-secondary); font-size:13px; cursor:pointer; }

.assets-tapestry .tapestry{ display:flex; flex-direction:column; }
.tapestry-row{ display:grid; grid-template-columns: 56px 1fr auto; gap:12px; align-items:center; padding:14px var(--space-5); border-bottom:1px solid var(--color-border); }
.tapestry-row:last-child{ border-bottom:none; }
.t-asset{ font-weight:700; font-size:12px; }
.t-amount{ font-size:13px; }
.frozen{ color:var(--color-text-muted); font-size:11px; margin-left:6px; }
.t-value{ font-size:13px; color:var(--color-text-secondary); }

.security-grid{ display:grid; grid-template-columns:1fr 1fr; gap:var(--space-5); margin-bottom:var(--space-5); }
.form-stack{ display:flex; flex-direction:column; gap:12px; padding: var(--space-5); }
.secret-vault{ margin: var(--space-5); padding:12px; background: var(--color-surface-input); border:1px dashed var(--color-border-strong); border-radius:12px; display:flex; flex-direction:column; gap:8px; }
.secret-row{ display:flex; gap:8px; align-items:center; font-size:13px; }
.secret{ color:var(--color-warning); }
.key-list{ list-style:none; margin:0; padding:0; display:flex; flex-direction:column; }
.key-row{ display:flex; justify-content:space-between; align-items:center; padding:12px var(--space-5); border-bottom:1px solid var(--color-border); }
.activity-ledger{ list-style:none; margin:0; padding:0; }
.ledger-activity{ display:flex; justify-content:space-between; align-items:center; padding:14px var(--space-5); border-bottom:1px solid var(--color-border); }
.a-topic{ font-weight:600; font-size:13px; text-transform:capitalize; }
.a-meta{ font-size:11px; color:var(--color-text-muted); display:flex; gap:8px; align-items:center; }

.guest-vault{ padding: var(--space-12) var(--space-6); text-align:center; }
.guest-inner{ display:flex; flex-direction:column; gap:16px; align-items:center; }
.guest-spark{ color:var(--color-brand); }
.skeleton{ padding: var(--space-5); display:flex; flex-direction:column; gap:12px; }
.muted-sm{ font-size:12px; color:var(--color-text-muted); }
.row-end{ display:flex; gap:8px; justify-content:flex-end; }
.qr-wrap{ display:flex; justify-content:center; padding: var(--space-4); }
.qr-img{ width:160px; height:160px; border-radius:12px; border:1px solid var(--color-border); }

@media (max-width: 900px){
  .hero-inner{ grid-template-columns:1fr; }
  .account-vault{ grid-template-columns:1fr; }
  .security-grid{ grid-template-columns:1fr; }
}
@media (prefers-reduced-motion: reduce){
  .avatar-holo{ animation:none; }
}
</style>
