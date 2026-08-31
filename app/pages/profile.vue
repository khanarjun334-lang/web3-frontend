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
import { ArrowRight, Inbox, Wallet as WalletIcon } from '@lucide/vue'
import type { MarketTicker } from '@/types/market'

definePageMeta({ title: 'Profile' })

const { t, te } = useI18n()

/** i18n 映射：缺 key 时回退原始值（labels/topic/action 由后端枚举驱动） */
function dictText(namespace: string, raw: string): string {
  const key = `${namespace}.${raw}`
  return te(key) ? t(key) : raw
}
const localePath = useLocalePath()

const auth = useAuthStore()
const authModal = useAuthModal()
const profile = useProfileStore()
const account = useAccountStore()
const {
  apiKeys,
  loadingApiKeys,
  activities,
  loadingActivities,
  labels,
  loadingLabels,
  memberLevels,
  loadingMemberLevels,
  otpSetup,
  loadingOtp,
} = storeToRefs(profile)
const { balances } = storeToRefs(account)

const displayName = computed(() => auth.user?.nickname ?? auth.user?.username ?? '--')
const registerTime = computed(() => (auth.user ? formatTime(auth.user.createdAt) : '--'))
const isPendingActivation = computed(() => auth.user?.state === 'pending')
const stateLabel = computed(() => {
  if (!auth.user?.state) return '--'
  return isPendingActivation.value ? t('profile.statePending') : t('profile.stateActive')
})

/* ---------- 钱包资产概览（真实余额 + 实时报价估值） ---------- */
const tickers = ref<Map<string, MarketTicker>>(new Map())
const walletLoading = ref(false)
const walletError = ref(false)

async function loadWallet() {
  walletLoading.value = true
  walletError.value = false
  try {
    const [ , allTickers ] = await Promise.all([
      account.balances.length > 0 ? Promise.resolve() : account.fetchBalances(),
      getAllTickers(),
    ] as const)
    tickers.value = allTickers
  } catch {
    walletError.value = true
  } finally {
    walletLoading.value = false
  }
}

function priceOf(asset: string): number | null {
  if (asset === 'USDT') return 1
  return tickers.value.get(`${asset}USDT`)?.lastPrice ?? null
}

interface WalletRow {
  asset: string
  available: number
  frozen: number
  total: number
  usdValue: number | null
}

const walletRows = computed<WalletRow[]>(() =>
  balances.value
    .map((b) => {
      const price = priceOf(b.asset)
      return { ...b, usdValue: price === null ? null : b.total * price }
    })
    .sort((a, b) => (b.usdValue ?? 0) - (a.usdValue ?? 0)),
)

const valuedRows = computed(() => walletRows.value.filter((r): r is WalletRow & { usdValue: number } => r.usdValue !== null))
const totalUsd = computed(() => valuedRows.value.reduce((sum, r) => sum + r.usdValue, 0))
const btcPrice = computed(() => priceOf('BTC'))
const totalBtc = computed(() => (btcPrice.value && btcPrice.value > 0 ? totalUsd.value / btcPrice.value : null))
/** 展示前 5 项有估值的资产 */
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
  userLoading.value = true
  userLoadError.value = false
  try {
    auth.user = await getCurrentUser()
  } catch {
    userLoadError.value = true
  } finally {
    userLoading.value = false
  }
}

const apiKeysError = ref(false)
async function loadApiKeys() {
  apiKeysError.value = false
  try {
    await profile.fetchApiKeys()
  } catch {
    apiKeysError.value = true
  }
}

const activitiesError = ref(false)
async function loadActivities(topic: 'all' | 'session' | 'password' | 'otp' = 'all') {
  activitiesError.value = false
  try {
    await profile.fetchActivities(topic)
  } catch {
    activitiesError.value = true
  }
}

async function setActivityTopic(topic: 'all' | 'session' | 'password' | 'otp') {
  activityTopic.value = topic
  await loadActivities(topic)
}

const labelsError = ref(false)
async function loadLabels() {
  labelsError.value = false
  try {
    await profile.fetchLabels()
  } catch {
    labelsError.value = true
  }
}

const memberLevelsError = ref(false)
async function loadMemberLevels() {
  memberLevelsError.value = false
  try {
    await profile.fetchMemberLevels()
  } catch {
    memberLevelsError.value = true
  }
}

const profileTabs = computed(() => [
  { key: 'account', label: t('profile.account') },
  { key: 'security', label: t('profile.security') },
  { key: 'activity', label: t('profile.activity') },
])

const editingNickname = ref(false)
const nicknameInput = ref('')

function startEditNickname() {
  nicknameInput.value = auth.user?.nickname ?? ''
  editingNickname.value = true
}

async function saveNickname() {
  await auth.updateProfile({ nickname: nicknameInput.value.trim() })
  editingNickname.value = false
}

const passwordForm = ref({ oldPassword: '', newPassword: '', confirmPassword: '' })
const changingPassword = ref(false)

async function submitChangePassword() {
  changingPassword.value = true
  try {
    await auth.updatePassword(passwordForm.value)
    passwordForm.value = { oldPassword: '', newPassword: '', confirmPassword: '' }
  } finally {
    changingPassword.value = false
  }
}

const createdKey = ref<{ kid: string; secret: string } | null>(null)

async function handleCreateApiKey() {
  const key = await profile.addApiKey()
  if (key?.secret) {
    createdKey.value = { kid: key.kid, secret: key.secret }
  }
}

async function copySecret() {
  if (!createdKey.value) return
  try {
    await navigator.clipboard.writeText(createdKey.value.secret)
  } catch {
    // ignore
  }
}

/* ---------- OTP ---------- */
const otpPanelOpen = ref(false)
const otpCodeInput = ref('')
const confirmingOtp = ref(false)

const toast = useToastStore()

async function openOtpPanel() {
  otpCodeInput.value = ''
  try {
    const setup = await profile.prepareOtp()
    if (setup) {
      otpPanelOpen.value = true
    }
  } catch {
    toast.push(t('common.loadFailed'), 'error')
  }
}

async function submitOtp() {
  if (!otpCodeInput.value) return
  confirmingOtp.value = true
  try {
    const ok = await profile.confirmOtp(otpCodeInput.value)
    if (ok) {
      otpPanelOpen.value = false
      otpCodeInput.value = ''
    }
  } finally {
    confirmingOtp.value = false
  }
}

onMounted(() => {
  // 未登录访客停留在引导面板：不发私有请求（401 会触发全局会话守卫跳登录）
  if (!auth.isAuthenticated) return
  void loadUser()
  void loadApiKeys()
  void loadActivities()
  void loadWallet()
  void loadLabels()
  void loadMemberLevels()
})
</script>

<template>
  <div class="profile-page">
    <h1 class="page-title">{{ t('profile.title') }}</h1>

    <div v-if="auth.isAuthenticated" class="profile-layout">
      <AppTabs
        :tabs="profileTabs"
        :model-value="activeTab"
        size="md"
        @update:model-value="activeTab = $event as 'account' | 'security' | 'activity'"
      />

      <div v-if="activeTab === 'account'" class="account-grid">
        <AppPanel class="profile-panel" data-testid="profile-account">
          <div v-if="userLoading" class="panel-skeleton">
            <AppSkeleton v-for="n in 6" :key="`usk-${n}`" variant="text" width="100%" />
          </div>
          <AppError
            v-else-if="userLoadError"
            :text="t('common.loadFailed')"
            @retry="loadUser"
          />
          <template v-else>
            <div class="profile-header">
              <div class="avatar">{{ displayName.slice(0, 1).toUpperCase() }}</div>
              <div class="profile-name">
                <span class="name-text">{{ displayName }}</span>
                <AppBadge :variant="isPendingActivation ? 'warning' : 'positive'" size="sm">{{ stateLabel }}</AppBadge>
              </div>
            </div>

            <div v-if="isPendingActivation" class="activate-banner" role="alert">
              {{ t('profile.activateBanner') }}
            </div>

            <div class="info-list">
              <div class="info-row">
                <span class="info-label">{{ t('profile.email') }}</span>
                <span class="info-value mono">{{ auth.user?.email ?? '--' }}</span>
              </div>
              <div class="info-row">
                <span class="info-label">{{ t('profile.uid') }}</span>
                <span class="info-value mono">{{ auth.user?.id || '--' }}</span>
              </div>
              <div class="info-row">
                <span class="info-label">{{ t('profile.nickname') }}</span>
                <div class="info-value">
                  <template v-if="!editingNickname">
                    <span>{{ displayName }}</span>
                    <AppButton variant="ghost" size="sm" @click="startEditNickname">{{ t('profile.edit') }}</AppButton>
                  </template>
                  <template v-else>
                    <AppInput v-model="nicknameInput" size="sm" class="nickname-input" />
                    <AppButton variant="primary" size="sm" @click="saveNickname">{{ t('profile.save') }}</AppButton>
                  </template>
                </div>
              </div>
              <div class="info-row">
                <span class="info-label">{{ t('profile.level') }}</span>
                <span class="info-value">Lv.{{ auth.user?.level ?? 0 }}</span>
              </div>
              <div class="info-row">
                <span class="info-label">{{ t('profile.labels') }}</span>
                <div class="info-value">
                  <div v-if="loadingLabels" class="panel-skeleton-inline">
                    <AppSkeleton variant="text" width="120px" />
                  </div>
                  <div v-else-if="labelsError" class="inline-error">
                    <span class="text-muted">{{ t('common.loadFailed') }}</span>
                    <AppButton variant="ghost" size="sm" @click="loadLabels">{{ t('common.retry') }}</AppButton>
                  </div>
                  <div v-else-if="labels.length > 0" class="label-list">
                    <AppBadge
                      v-for="label in labels"
                      :key="label.key"
                      :variant="label.value === 'verified' ? 'positive' : 'neutral'"
                      size="sm"
                    >
                      {{ dictText('profile.label', label.key) }}: {{ dictText('profile.label', label.value) }}
                    </AppBadge>
                  </div>
                  <span v-else class="text-muted">--</span>
                </div>
              </div>
              <div class="info-row">
                <span class="info-label">{{ t('profile.registerTime') }}</span>
                <span class="info-value">{{ registerTime }}</span>
              </div>
            </div>

            <AppButton variant="secondary" class="logout-btn" @click="auth.logout()">
              {{ t('profile.logout') }}
            </AppButton>
          </template>
        </AppPanel>

        <AppPanel class="profile-panel wallet-panel" data-testid="profile-wallet">
          <div class="panel-title-row">
            <h3 class="panel-title">{{ t('profile.walletTitle') }}</h3>
            <AppButton variant="ghost" size="sm" class="wallet-link" @click="navigateTo(localePath('/assets'))">
              {{ t('profile.viewAllAssets') }}
              <ArrowRight :size="14" aria-hidden="true" />
            </AppButton>
          </div>

          <div v-if="walletLoading" class="panel-skeleton">
            <AppSkeleton variant="text" width="60%" height="32px" />
            <AppSkeleton v-for="n in 4" :key="`wsk-${n}`" variant="text" width="100%" />
          </div>
          <AppError v-else-if="walletError" :text="t('common.loadFailed')" @retry="loadWallet" />
          <template v-else>
            <div class="wallet-total">
              <span class="wallet-total-label">{{ t('profile.totalEstValue') }}</span>
              <PriceDisplay :value="totalUsd" :digits="2" size="lg" />
              <span class="wallet-total-btc mono">
                ≈ {{ formatAmount(totalBtc, 6) }} BTC
              </span>
            </div>

            <div v-if="topWalletRows.length === 0" class="wallet-empty">
              <WalletIcon :size="20" aria-hidden="true" />
              <span>{{ t('profile.walletEmpty') }}</span>
            </div>
            <ul v-else class="wallet-list">
              <li v-for="row in topWalletRows" :key="row.asset" class="wallet-row">
                <span class="wallet-asset mono">{{ row.asset }}</span>
                <span class="wallet-amounts">
                  <span class="wallet-amount mono">{{ formatAmount(row.available, 4) }}</span>
                  <span v-if="row.frozen > 0" class="wallet-frozen mono">
                    {{ t('profile.frozen') }} {{ formatAmount(row.frozen, 4) }}
                  </span>
                </span>
                <span class="wallet-value mono">
                  {{ row.usdValue !== null ? `$${formatPrice(row.usdValue, 2)}` : '--' }}
                </span>
              </li>
            </ul>
          </template>
        </AppPanel>
      </div>

      <template v-if="activeTab === 'security'">
        <AppPanel class="profile-panel" data-testid="profile-otp">
          <div class="panel-title-row">
            <h3 class="panel-title">{{ t('profile.otp') }}</h3>
            <AppButton
              v-if="!otpPanelOpen"
              variant="secondary"
              size="sm"
              :loading="loadingOtp"
              @click="openOtpPanel"
            >
              {{ t('profile.enableOtp') }}
            </AppButton>
          </div>

          <div v-if="otpPanelOpen" class="otp-setup">
            <p class="otp-hint">{{ t('profile.otpScanHint') }}</p>
            <div class="otp-qr">
              <img
                v-if="otpSetup?.barcode"
                :src="otpSetup.barcode"
                alt="OTP QR"
                class="otp-qr-img"
              >
              <div v-else-if="!loadingOtp" class="otp-qr-missing">
                <span>{{ t('profile.otpQrMissing') }}</span>
                <AppButton variant="ghost" size="sm" @click="openOtpPanel">
                  {{ t('common.retry') }}
                </AppButton>
              </div>
              <AppSkeleton v-else variant="rect" width="160px" height="160px" />
            </div>
            <AppInput
              v-model="otpCodeInput"
              :label="t('profile.otpCode')"
              maxlength="6"
              autocomplete="one-time-code"
            />
            <div class="otp-actions">
              <AppButton variant="ghost" size="sm" @click="otpPanelOpen = false">
                {{ t('common.cancel') }}
              </AppButton>
              <AppButton
                variant="primary"
                size="sm"
                :loading="confirmingOtp"
                :disabled="otpCodeInput.length < 4"
                @click="submitOtp"
              >
                {{ t('profile.confirmOtp') }}
              </AppButton>
            </div>
          </div>
        </AppPanel>

        <AppPanel class="profile-panel" data-testid="profile-security">
          <h3 class="panel-title">{{ t('profile.changePassword') }}</h3>
          <div class="form-stack">
            <AppInput
              v-model="passwordForm.oldPassword"
              type="password"
              :label="t('profile.oldPassword')"
              autocomplete="current-password"
            />
            <AppInput
              v-model="passwordForm.newPassword"
              type="password"
              :label="t('profile.newPassword')"
              autocomplete="new-password"
            />
            <AppInput
              v-model="passwordForm.confirmPassword"
              type="password"
              :label="t('profile.confirmPassword')"
              autocomplete="new-password"
            />
            <AppButton
              variant="primary"
              :loading="changingPassword"
              :disabled="!passwordForm.oldPassword || !passwordForm.newPassword || passwordForm.newPassword !== passwordForm.confirmPassword"
              @click="submitChangePassword"
            >
              {{ changingPassword ? t('common.loading') : t('profile.changePassword') }}
            </AppButton>
          </div>
        </AppPanel>

        <AppPanel class="profile-panel" data-testid="profile-api-keys">
          <div class="panel-title-row">
            <h3 class="panel-title">{{ t('profile.apiKeys') }}</h3>
            <AppButton variant="secondary" size="sm" @click="handleCreateApiKey">{{ t('profile.createApiKey') }}</AppButton>
          </div>

          <div v-if="createdKey" class="secret-banner">
            <p class="secret-hint">{{ t('profile.apiKeyCreated') }}</p>
            <div class="secret-row">
              <span class="secret-label">Key</span>
              <span class="secret-value mono">{{ createdKey.kid }}</span>
            </div>
            <div class="secret-row">
              <span class="secret-label">Secret</span>
              <span class="secret-value mono">{{ createdKey.secret }}</span>
              <AppButton variant="secondary" size="sm" @click="copySecret">{{ t('profile.copySecret') }}</AppButton>
            </div>
          </div>

<AppError v-if="apiKeysError" :text="t('common.loadFailed')" @retry="loadApiKeys" />
          <div v-else-if="loadingApiKeys" class="panel-skeleton">
            <AppSkeleton v-for="n in 3" :key="`ksk-${n}`" variant="text" width="100%" />
          </div>
          <ul v-else-if="apiKeys.length > 0" class="key-list" data-testid="api-key-list">
            <li v-for="key in apiKeys" :key="key.id" class="key-item">
              <div>
                <div class="key-kid mono">{{ key.kid }}</div>
                <div class="key-meta">{{ key.algorithm }} · {{ formatTime(key.createdAt) }}</div>
              </div>
              <AppButton variant="danger" size="sm" @click="profile.removeApiKey(key.id)">
                {{ t('profile.delete') }}
              </AppButton>
            </li>
          </ul>
          <AppEmpty v-else :text="t('profile.noApiKeys')" :icon="Inbox" />
        </AppPanel>

        <AppPanel class="profile-panel" data-testid="profile-member-levels">
          <h3 class="panel-title">{{ t('profile.memberLevels') }}</h3>
          <AppError v-if="memberLevelsError" :text="t('common.loadFailed')" @retry="loadMemberLevels" />
          <div v-else-if="loadingMemberLevels" class="panel-skeleton">
            <AppSkeleton v-for="n in 3" :key="`mlsk-${n}`" variant="text" width="100%" />
          </div>
          <div v-else-if="memberLevels" class="levels-list">
            <div class="level-row">
              <span class="level-name">{{ t('profile.levelDeposit') }}</span>
              <span class="level-value mono">Lv.{{ memberLevels.deposit }}</span>
            </div>
            <div class="level-row">
              <span class="level-name">{{ t('profile.levelWithdraw') }}</span>
              <span class="level-value mono">Lv.{{ memberLevels.withdraw }}</span>
            </div>
            <div class="level-row">
              <span class="level-name">{{ t('profile.levelTrading') }}</span>
              <span class="level-value mono">Lv.{{ memberLevels.trading }}</span>
            </div>
          </div>
          <AppEmpty v-else :text="t('profile.noMemberLevels')" :icon="Inbox" />
        </AppPanel>
      </template>

      <AppPanel v-if="activeTab === 'activity'" class="profile-panel" data-testid="profile-activity">
        <div class="panel-title-row">
          <h3 class="panel-title">{{ t('profile.activity') }}</h3>
          <AppTabs
            size="sm"
            :tabs="activityTopicTabs"
            :model-value="activityTopic"
            @update:model-value="setActivityTopic($event as 'all' | 'session' | 'password' | 'otp')"
          />
        </div>
        <AppError v-if="activitiesError" :text="t('common.loadFailed')" @retry="loadActivities(activityTopic)" />
        <div v-else-if="loadingActivities" class="panel-skeleton">
          <AppSkeleton v-for="n in 4" :key="`ask-${n}`" variant="text" width="100%" />
        </div>
        <ul v-else-if="activities.length > 0" class="activity-list">
          <li v-for="item in activities" :key="item.id" class="activity-item">
            <div class="activity-main">
              <span class="activity-topic">{{ dictText('profile.activityTopic', item.topic) }}</span>
              <AppBadge v-if="item.action" variant="neutral" size="sm">{{ item.action }}</AppBadge>
            </div>
            <div class="activity-meta">
              <AppBadge v-if="item.result" :variant="item.result === 'success' ? 'positive' : 'negative'" size="sm">
                {{ item.result }}
              </AppBadge>
              <span v-if="item.ip" class="activity-ip mono" :title="item.userAgent ?? undefined">{{ item.ip }}</span>
              <span class="activity-time mono">{{ formatTime(item.createdAt) }}</span>
            </div>
          </li>
        </ul>
        <AppEmpty v-else :text="t('profile.noActivity')" :icon="Inbox" />
      </AppPanel>
    </div>

    <AppPanel v-else class="guest-panel">
      <div class="guest-content">
        <User class="guest-icon" :size="40" aria-hidden="true" />
        <p class="guest-text">{{ t('profile.notLoggedIn') }}</p>
        <div class="guest-actions">
          <AppButton variant="primary" @click="authModal.open('login')">{{ t('profile.goLogin') }}</AppButton>
          <AppButton variant="secondary" @click="authModal.open('register')">{{ t('profile.registerAccount') }}</AppButton>
        </div>
      </div>
    </AppPanel>
  </div>
</template>

<style scoped>
.profile-page {
  max-width: 1040px;
  margin: 0 auto;
  padding: var(--space-8) var(--space-6) var(--space-12);
}

.page-title {
  margin: 0 0 var(--space-6);
  font-size: var(--text-h1);
  font-weight: 700;
  color: var(--color-text-primary);
}

.profile-layout {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

/* 账户 tab 双栏：左用户信息 / 右资产概览 */
.account-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: var(--space-5);
  align-items: start;
}

@media (max-width: 900px) {
  .account-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.profile-panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.profile-panel :deep(.panel-body) {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.profile-header {
  display: flex;
  align-items: center;
  gap: var(--space-4);
}

.avatar {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--color-brand-soft);
  color: var(--color-brand);
  font-size: 28px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
}

.profile-name {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.name-text {
  font-size: var(--text-body);
  font-weight: 700;
  color: var(--color-text-primary);
}

.activate-banner {
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-field);
  border: 1px solid var(--color-warning-soft);
  background: var(--color-warning-soft);
  color: var(--color-warning);
  font-size: var(--text-sm);
  line-height: var(--leading-normal);
}

.info-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: var(--text-body);
  gap: var(--space-3);
}

.info-label {
  color: var(--color-text-muted);
  flex-shrink: 0;
}

.info-value {
  color: var(--color-text-primary);
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-wrap: wrap;
  justify-content: flex-end;
}

.info-value.mono {
  font-family: var(--font-mono);
}

.nickname-input {
  width: 180px;
}

.logout-btn {
  align-self: flex-start;
}

/* ---------- 资产概览卡 ---------- */
.wallet-panel :deep(.panel-body) {
  min-height: 320px;
}

.wallet-link {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
}

.wallet-total {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-4);
  border-radius: var(--radius-field);
  background: var(--color-brand-soft);
  border: 1px solid var(--color-border);
}

.wallet-total-label {
  font-size: var(--text-caption);
  color: var(--color-text-muted);
}

.wallet-total-btc {
  font-size: var(--text-caption);
  color: var(--color-text-secondary);
}

.wallet-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.wallet-row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-2);
  border-bottom: 1px solid var(--color-border);
  font-size: var(--text-sm);
}

.wallet-row:last-child {
  border-bottom: none;
}

.wallet-asset {
  color: var(--color-text-primary);
  font-weight: 600;
}

.wallet-amounts {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.wallet-amount {
  color: var(--color-text-primary);
}

.wallet-frozen {
  color: var(--color-text-muted);
  font-size: var(--text-caption);
}

.wallet-value {
  color: var(--color-text-secondary);
  text-align: right;
}

.wallet-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  padding: var(--space-8) var(--space-3);
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.panel-title {
  margin: 0;
  font-size: var(--text-body);
  font-weight: 700;
  color: var(--color-text-primary);
}

.panel-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.form-stack {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.secret-banner {
  padding: var(--space-3);
  background: var(--color-brand-soft);
  border: 1px dashed var(--color-brand);
  border-radius: var(--radius-field);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.secret-hint {
  margin: 0;
  font-size: var(--text-caption);
  color: var(--color-text-secondary);
}

.secret-row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-sm);
  word-break: break-all;
}

.secret-label {
  color: var(--color-text-muted);
  flex-shrink: 0;
  font-weight: 600;
}

.secret-value {
  font-family: var(--font-mono);
  color: var(--color-text-primary);
  flex: 1 1 auto;
}

.panel-skeleton {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.key-list,
.activity-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.key-item,
.activity-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-3);
  background: var(--color-surface-input);
  border-radius: var(--radius-field);
  font-size: var(--text-sm);
}

.key-kid {
  color: var(--color-text-primary);
  margin-bottom: 2px;
}

.key-meta {
  color: var(--color-text-muted);
  font-size: var(--text-caption);
}

.activity-topic {
  color: var(--color-text-primary);
  text-transform: capitalize;
}

.activity-time {
  color: var(--color-text-muted);
  font-size: var(--text-caption);
}

/* Labels */
.label-list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  justify-content: flex-end;
}

.inline-error {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-sm);
}

.text-muted {
  color: var(--color-text-muted);
}

.panel-skeleton-inline {
  display: inline-block;
  width: 120px;
}

/* OTP */
.otp-setup {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.otp-hint {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
}

.otp-qr {
  display: flex;
  justify-content: center;
}

.otp-qr-missing {
  width: 160px;
  height: 160px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-field);
  color: var(--color-text-muted);
  font-size: var(--text-caption);
  text-align: center;
  padding: var(--space-3);
}

.otp-qr-img {
  width: 160px;
  height: 160px;
  border-radius: var(--radius-field);
  border: 1px solid var(--color-border);
  object-fit: contain;
}

.otp-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-3);
}

/* Member levels */
.levels-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.level-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--space-3);
  background: var(--color-surface-input);
  border-radius: var(--radius-field);
  font-size: var(--text-sm);
}

.level-name {
  color: var(--color-text-primary);
}

.level-value {
  color: var(--color-brand);
  font-weight: 700;
}

/* Activity item with action/ip */
.activity-main,
.activity-meta {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.activity-ip {
  color: var(--color-text-muted);
  font-size: var(--text-caption);
}

.guest-panel {
  padding: var(--space-12) var(--space-6);
}

.guest-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-4);
  text-align: center;
}

.guest-icon {
  color: var(--color-text-muted);
}

.guest-text {
  margin: 0;
  font-size: var(--text-body);
  color: var(--color-text-secondary);
}

.guest-actions {
  display: flex;
  gap: var(--space-3);
  justify-content: center;
}

@media (max-width: 768px) {
  .profile-page {
    padding: var(--space-6) var(--space-4) var(--space-8);
  }

  .info-row {
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-1);
  }

  .info-value {
    justify-content: flex-start;
  }

  .secret-row {
    flex-wrap: wrap;
  }

  .guest-actions {
    flex-direction: column;
    width: 100%;
  }
}
</style>
