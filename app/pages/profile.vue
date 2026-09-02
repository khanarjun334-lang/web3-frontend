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
import { getCurrentUser } from '@/api/profile'
import { ArrowRight, Inbox, Wallet as WalletIcon, LogOut, Copy } from '@lucide/vue'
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
  return isPendingActivation.value ? t('profile.statePending') : '正常'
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
    <div class="page-header">
      <h1 class="page-title">个人中心</h1>
      <p class="page-desc">管理您的账户信息、安全设置及资产</p>
    </div>

    <div class="hero-card">
      <div class="hero-left">
        <div class="hero-name">{{ displayName }}</div>
        <div class="hero-meta">
          <span class="mono">{{ auth.user?.email ?? '--' }}</span>
          <span class="sep">·</span>
          <span class="mono">UID {{ auth.user?.id || '—' }}</span>
          <span class="status"><span class="dot"></span> {{ stateLabel }}</span>
        </div>
      </div>
      <div class="hero-right">
        <div class="asset-card">
          <div class="asset-head">总资产估值</div>
          <div class="asset-amount">
            <span class="amount-main">${{ formatPrice(totalUsd, 2) }}</span>
            <span class="amount-sub mono">≈ {{ formatAmount(totalBtc, 6) }} BTC</span>
          </div>
          <div class="asset-list">
            <div v-for="r in topWalletRows" :key="r.asset" class="asset-row">
              <span class="asset-name">{{ r.asset }}</span>
              <span class="asset-amount mono">{{ formatAmount(r.total, 4) }}</span>
              <span class="asset-value mono">${{ formatPrice(r.usdValue, 2) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-if="auth.isAuthenticated" class="profile-layout">
      <div class="tab-nav">
        <button v-for="tab in profileTabs" :key="tab.key" class="tab-item" :class="{ active: activeTab===tab.key }" @click="activeTab=tab.key as any">
          {{ tab.label }}
        </button>
      </div>

      <div v-if="activeTab === 'account'" class="account-grid">
        <div class="panel">
          <div class="panel-head">
            <h3>账户信息</h3>
            <span v-if="!isPendingActivation" class="mini-status"><span class="dot"></span> 已验证</span>
          </div>
          <div v-if="userLoading" class="panel-body"><AppSkeleton v-for="n in 5" :key="n" variant="text" width="100%"/></div>
          <AppError v-else-if="userLoadError" :text="t('common.loadFailed')" @retry="loadUser"/>
          <template v-else>
            <div class="info-list">
              <div class="info-row"><span class="label">登录邮箱</span><span class="value mono">{{ auth.user?.email ?? '--' }}</span></div>
              <div class="info-row"><span class="label">UID</span><span class="value mono">{{ auth.user?.id || '—' }} <button class="icon-btn" @click="navigator.clipboard.writeText(auth.user?.id||'')"><Copy :size="12"/></button></span></div>
              <div class="info-row"><span class="label">昵称</span>
                <span class="value">
                  <template v-if="!editingNickname">{{ displayName }} <button class="text-btn" @click="startEditNickname">{{ t('profile.edit') }}</button></template>
                  <template v-else><AppInput v-model="nicknameInput" size="sm" class="nick-input"/><AppButton variant="primary" size="sm" @click="saveNickname">{{ t('profile.save') }}</AppButton></template>
                </span>
              </div>
              <div class="info-row"><span class="label">认证等级</span><span class="value">Lv.{{ auth.user?.level ?? 0 }}</span></div>
              <div class="info-row"><span class="label">认证标签</span>
                <span class="value">
                  <span v-if="loadingLabels"><AppSkeleton variant="text" width="100px"/></span>
                  <span v-else-if="labels.length" class="tag-list">
                    <span v-for="l in labels" :key="l.key" class="tag">{{ l.key }} · {{ l.value }}</span>
                  </span>
                  <span v-else class="muted">--</span>
                </span>
              </div>
              <div class="info-row"><span class="label">注册时间</span><span class="value mono">{{ registerTime }}</span></div>
            </div>
            <div class="panel-foot">
              <button class="logout-btn" @click="auth.logout()"><LogOut :size="14"/> {{ t('profile.logout') }}</button>
            </div>
          </template>
        </div>

        <div class="panel">
          <div class="panel-head"><h3>资产概览</h3><button class="link-btn" @click="navigateTo(localePath('/assets'))">全部资产 <ArrowRight :size="12"/></button></div>
          <div v-if="walletLoading" class="panel-body"><AppSkeleton variant="text" width="60%" height="28px"/><AppSkeleton v-for="n in 4" :key="n" variant="text" width="100%"/></div>
          <AppError v-else-if="walletError" :text="t('common.loadFailed')" @retry="loadWallet"/>
          <template v-else>
            <div v-if="!topWalletRows.length" class="empty"><WalletIcon :size="20"/><span>{{ t('profile.walletEmpty') }}</span></div>
            <div v-else class="asset-table">
              <div v-for="r in topWalletRows" :key="r.asset" class="table-row">
                <span class="asset-name">{{ r.asset }}</span>
                <span class="mono">{{ formatAmount(r.available,4) }}</span>
                <span class="mono muted">${{ r.usdValue!==null ? formatPrice(r.usdValue,2) : '--' }}</span>
              </div>
            </div>
          </template>
        </div>
      </div>

      <template v-if="activeTab === 'security'">
        <div class="security-grid">
          <AppPanel class="panel"><div class="panel-head"><h3>两步验证</h3></div>
            <div v-if="otpPanelOpen" class="panel-body">
              <p class="muted">请使用验证器扫描二维码</p>
              <div class="qr-wrap"><img v-if="otpSetup?.barcode" :src="otpSetup.barcode" class="qr-img"/><AppSkeleton v-else variant="rect" width="160" height="160"/></div>
              <AppInput v-model="otpCodeInput" label="验证码" maxlength="6"/><div class="row-end"><AppButton variant="ghost" size="sm" @click="otpPanelOpen=false">{{ t('common.cancel') }}</AppButton><AppButton variant="primary" size="sm" :loading="confirmingOtp" @click="submitOtp">{{ t('profile.confirmOtp') }}</AppButton></div>
            </div>
            <div v-else class="panel-body"><AppButton variant="secondary" size="sm" :loading="loadingOtp" @click="openOtpPanel">{{ t('profile.enableOtp') }}</AppButton></div>
          </AppPanel>
          <AppPanel class="panel"><h3 class="panel-title">修改密码</h3>
            <div class="form-stack"><AppInput v-model="passwordForm.oldPassword" type="password" label="原密码"/><AppInput v-model="passwordForm.newPassword" type="password" label="新密码"/><AppInput v-model="passwordForm.confirmPassword" type="password" label="确认密码"/><AppButton variant="primary" :loading="changingPassword" @click="submitChangePassword">确认修改</AppButton></div>
          </AppPanel>
        </div>
        <AppPanel class="panel"><div class="panel-head"><h3>API 密钥</h3><AppButton variant="secondary" size="sm" @click="handleCreateApiKey">{{ t('profile.createApiKey') }}</AppButton></div>
          <div v-if="createdKey" class="secret-box"><div class="secret-row"><span class="mono">{{ createdKey.kid }}</span><span class="mono secret">{{ createdKey.secret }}</span><button class="icon-btn" @click="copySecret"><Copy :size="14"/></button></div></div>
          <ul v-if="apiKeys.length" class="key-list"><li v-for="k in apiKeys" :key="k.id" class="key-row"><span class="mono">{{ k.kid }}</span><span class="muted">{{ k.algorithm }} · {{ formatTime(k.createdAt) }}</span><AppButton variant="danger" size="sm" @click="profile.removeApiKey(k.id)">删除</AppButton></li></ul>
          <AppEmpty v-else :text="t('profile.noApiKeys')" :icon="Inbox"/>
        </AppPanel>
      </template>

      <AppPanel v-if="activeTab === 'activity'" class="panel">
        <div class="panel-head"><h3>活动记录</h3><AppTabs size="sm" :tabs="activityTopicTabs" :model-value="activityTopic" @update:model-value="setActivityTopic($event as any)"/></div>
        <div v-if="loadingActivities" class="panel-body"><AppSkeleton v-for="n in 4" :key="n" variant="text" width="100%"/></div>
        <ul v-else-if="activities.length" class="activity-list">
          <li v-for="a in activities" :key="a.id" class="activity-row">
            <span class="topic">{{ dictText('profile.activityTopic', a.topic) }}</span>
            <span class="meta mono">{{ a.ip ?? '--' }} · {{ formatTime(a.createdAt) }}</span>
            <AppBadge :variant="a.result==='success'?'positive':'negative'" size="sm">{{ a.result }}</AppBadge>
          </li>
        </ul>
        <AppEmpty v-else :text="t('profile.noActivity')" :icon="Inbox"/>
      </AppPanel>
    </div>

    <AppPanel v-else class="guest-panel">
      <div class="guest-inner"><p>{{ t('profile.notLoggedIn') }}</p><div class="guest-actions"><AppButton variant="primary" @click="authModal.open('login')">{{ t('profile.goLogin') }}</AppButton><AppButton variant="secondary" @click="authModal.open('register')">{{ t('profile.registerAccount') }}</AppButton></div></div>
    </AppPanel>
  </div>
</template>

<style scoped>
.profile-page{ max-width: 1120px; margin: 0 auto; padding: 32px 24px 48px; }
.page-header{ margin-bottom: 24px; }
.page-title{ margin:0 0 8px; font-size: 28px; font-weight: 700; letter-spacing: -0.02em; line-height:1; }
.page-desc{ margin:0; font-size: 14px; color: var(--color-text-secondary); }

.hero-card{ display:grid; grid-template-columns: 1.1fr 0.9fr; gap: 32px; padding: 24px; background: var(--color-surface); border: 1px solid var(--color-border); border-radius: 12px; margin-bottom: 24px; }
.hero-left{ display:flex; flex-direction:column; gap: 10px; justify-content:center; }
.hero-name{ font-size: 18px; font-weight: 600; }
.hero-meta{ display:flex; gap: 8px; align-items:center; font-size: 13px; color: var(--color-text-secondary); flex-wrap:wrap; }
.hero-meta .sep{ opacity:0.4; }
.status{ display:inline-flex; align-items:center; gap:6px; font-size: 12px; color: var(--color-positive); }
.status .dot{ width:6px; height:6px; border-radius:50%; background: var(--color-positive); }
.hero-right{ display:flex; justify-content:flex-end; }
.asset-card{ width:100%; max-width: 380px; background: var(--color-surface); border: 1px solid var(--color-border); border-radius: 12px; padding: 16px; }
.asset-head{ font-size: 13px; font-weight: 600; color: var(--color-text-secondary); margin-bottom: 12px; }
.asset-amount{ display:flex; flex-direction:column; gap: 4px; margin-bottom: 16px; }
.amount-main{ font-size: 30px; font-weight: 700; letter-spacing: -0.02em; line-height:1; }
.amount-sub{ font-size: 12px; color: var(--color-text-muted); }
.asset-list{ display:flex; flex-direction:column; border-top: 1px solid var(--color-border); }
.asset-row{ display:grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--color-border); font-size: 13px; }
.asset-row:last-child{ border-bottom:none; }
.asset-row .asset-name{ font-weight: 600; }
.asset-row .mono{ text-align:right; }

.tab-nav{ display:flex; gap: 20px; border-bottom: 1px solid var(--color-border); margin-bottom: 24px; }
.tab-item{ background:none; border:none; padding: 12px 2px; font-size: 14px; font-weight: 500; color: var(--color-text-muted); cursor:pointer; border-bottom: 2px solid transparent; margin-bottom:-1px; }
.tab-item.active{ color: var(--color-text-primary); border-bottom-color: var(--color-text-primary); }

.account-grid{ display:grid; grid-template-columns: 1.05fr 0.95fr; gap: 20px; align-items:start; }
.panel{ background: var(--color-surface); border: 1px solid var(--color-border); border-radius: 12px; overflow:hidden; }
.panel-head{ display:flex; justify-content:space-between; align-items:center; padding: 16px 20px; border-bottom: 1px solid var(--color-border); }
.panel-head h3{ margin:0; font-size: 15px; font-weight: 600; }
.mini-status{ display:inline-flex; align-items:center; gap:6px; font-size: 12px; color: var(--color-positive); }
.mini-status .dot{ width:6px; height:6px; border-radius:50%; background: var(--color-positive); }
.info-list{ display:flex; flex-direction:column; }
.info-row{ display:flex; justify-content:space-between; align-items:center; padding: 14px 20px; border-bottom: 1px solid var(--color-border); font-size: 13px; }
.info-row:last-child{ border-bottom:none; }
.label{ color: var(--color-text-secondary); }
.value{ color: var(--color-text-primary); display:flex; gap:8px; align-items:center; }
.value.mono{ font-family: var(--font-mono); font-size: 13px; }
.icon-btn{ width:22px; height:22px; display:inline-flex; align-items:center; justify-content:center; border:1px solid var(--color-border); border-radius:6px; background: var(--color-surface); cursor:pointer; }
.text-btn{ background:none; border:1px solid var(--color-border); border-radius:6px; padding:4px 8px; font-size:12px; cursor:pointer; }
.nick-input{ width:160px; }
.tag-list{ display:flex; gap:6px; flex-wrap:wrap; }
.tag{ padding:4px 8px; border-radius: 6px; font-size: 12px; border:1px solid var(--color-border); background: var(--color-surface-input); }
.panel-foot{ padding: 16px 20px; border-top:1px solid var(--color-border); }
.logout-btn{ display:inline-flex; gap:8px; align-items:center; padding:8px 12px; border-radius:8px; border:1px solid var(--color-border); background: var(--color-surface); font-size:13px; cursor:pointer; }
.link-btn{ background:none; border:none; font-size:13px; color: var(--color-text-secondary); cursor:pointer; display:flex; gap:4px; align-items:center; }
.asset-table{ display:flex; flex-direction:column; }
.table-row{ display:grid; grid-template-columns: 1fr 1fr 1fr; gap:12px; padding:12px 20px; border-bottom:1px solid var(--color-border); font-size:13px; }
.table-row:last-child{ border-bottom:none; }
.muted{ color: var(--color-text-muted); }
.empty{ display:flex; gap:8px; align-items:center; justify-content:center; padding:32px; color: var(--color-text-muted); }
.security-grid{ display:grid; grid-template-columns:1fr 1fr; gap:20px; margin-bottom:20px; }
.form-stack{ display:flex; flex-direction:column; gap:12px; padding:20px; }
.secret-box{ margin:0 20px 16px; padding:12px; background: var(--color-surface-input); border:1px solid var(--color-border); border-radius:8px; }
.secret-row{ display:flex; gap:8px; align-items:center; font-size:13px; }
.secret{ color: var(--color-warning); word-break:break-all; }
.key-list{ list-style:none; margin:0; padding:0; }
.key-row{ display:flex; justify-content:space-between; align-items:center; padding:12px 20px; border-bottom:1px solid var(--color-border); }
.activity-list{ list-style:none; margin:0; padding:0; }
.activity-row{ display:flex; justify-content:space-between; align-items:center; padding:14px 20px; border-bottom:1px solid var(--color-border); }
.topic{ font-weight:500; font-size:13px; }
.meta{ font-size:12px; color: var(--color-text-muted); }
.guest-panel{ padding:48px 24px; text-align:center; }
.guest-inner{ display:flex; flex-direction:column; gap:16px; align-items:center; }
@media (max-width: 900px){
  .hero-card{ grid-template-columns:1fr; }
  .account-grid{ grid-template-columns:1fr; }
  .security-grid{ grid-template-columns:1fr; }
}
</style>
