<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { useProfileStore } from '@/stores/profile'
import { formatTime } from '@/utils/format'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppEmpty from '@/components/common/AppEmpty.vue'
import AppError from '@/components/common/AppError.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppPanel from '@/components/ui/AppPanel.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import AppTabs from '@/components/ui/AppTabs.vue'
import { getCurrentUser } from '@/api/profile'
import { Inbox, User } from '@lucide/vue'

definePageMeta({ title: 'Profile' })

const { t } = useI18n()
const localePath = useLocalePath()

const auth = useAuthStore()
const profile = useProfileStore()
const { apiKeys, loadingApiKeys, activities, loadingActivities } = storeToRefs(profile)

const displayName = computed(() => auth.user?.nickname ?? auth.user?.username ?? '--')
const registerTime = computed(() => (auth.user ? formatTime(auth.user.createdAt) : '--'))
const isPendingActivation = computed(() => auth.user?.state === 'pending')
const stateLabel = computed(() => {
  if (!auth.user?.state) return '--'
  return isPendingActivation.value ? t('profile.statePending') : t('profile.stateActive')
})

const activeTab = ref<'account' | 'security' | 'activity'>('account')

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
async function loadActivities() {
  activitiesError.value = false
  try {
    await profile.fetchActivities('all')
  } catch {
    activitiesError.value = true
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

onMounted(() => {
  void loadUser()
  void loadApiKeys()
  void loadActivities()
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

      <AppPanel v-if="activeTab === 'account'" class="profile-panel" data-testid="profile-account">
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
              <span class="info-label">{{ t('profile.registerTime') }}</span>
              <span class="info-value">{{ registerTime }}</span>
            </div>
          </div>

          <AppButton variant="secondary" class="logout-btn" @click="auth.logout()">
            {{ t('profile.logout') }}
          </AppButton>
        </template>
      </AppPanel>

      <template v-if="activeTab === 'security'">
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
      </template>

      <AppPanel v-if="activeTab === 'activity'" class="profile-panel" data-testid="profile-activity">
        <h3 class="panel-title">{{ t('profile.activity') }}</h3>
        <AppError v-if="activitiesError" :text="t('common.loadFailed')" @retry="loadActivities" />
        <div v-else-if="loadingActivities" class="panel-skeleton">
          <AppSkeleton v-for="n in 4" :key="`ask-${n}`" variant="text" width="100%" />
        </div>
        <ul v-else-if="activities.length > 0" class="activity-list">
          <li v-for="item in activities" :key="item.id" class="activity-item">
            <span class="activity-topic">{{ item.topic }}</span>
            <AppBadge v-if="item.result" :variant="item.result === 'success' ? 'positive' : 'negative'" size="sm">
              {{ item.result }}
            </AppBadge>
            <span class="activity-time mono">{{ formatTime(item.createdAt) }}</span>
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
          <AppButton variant="primary" @click="navigateTo(localePath('/auth/login'))">{{ t('profile.goLogin') }}</AppButton>
          <AppButton variant="secondary" @click="navigateTo(localePath('/auth/register'))">{{ t('profile.registerAccount') }}</AppButton>
        </div>
      </div>
    </AppPanel>
  </div>
</template>

<style scoped>
.profile-page {
  max-width: 720px;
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
