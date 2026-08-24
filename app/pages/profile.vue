<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { useProfileStore } from '@/stores/profile'
import { formatTime } from '@/utils/format'

definePageMeta({ title: '个人中心' })

const { t } = useI18n()
const localePath = useLocalePath()

const auth = useAuthStore()
const profile = useProfileStore()
const { apiKeys, loadingApiKeys, activities, loadingActivities } = storeToRefs(profile)

const displayName = computed(() => auth.user?.nickname ?? auth.user?.username ?? '--')
const registerTime = computed(() =>
  auth.user ? formatTime(auth.user.createdAt) : '--',
)
/** 账号未激活（pending）：所有交易接口会被拒，需引导完成邮箱验证（文档「门槛一」） */
const isPendingActivation = computed(() => auth.user?.state === 'pending')
const stateLabel = computed(() => {
  if (!auth.user?.state) return '--'
  return isPendingActivation.value ? t('profile.statePending') : t('profile.stateActive')
})

/* ---------- 编辑资料 ---------- */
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

/* ---------- 修改密码 ---------- */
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

/* ---------- API Keys ---------- */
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
  void auth.fetchCurrentUser()
  void profile.fetchApiKeys()
  void profile.fetchActivities('all')
})
</script>

<template>
  <div class="profile-page">
    <h1 class="page-title">{{ t('profile.title') }}</h1>

    <div v-if="auth.isAuthenticated" class="profile-layout">
      <!-- 基本信息 -->
      <div class="profile-card">
        <div class="avatar">{{ displayName.slice(0, 1).toUpperCase() }}</div>
        <div class="profile-info">
          <div class="info-row">
            <span class="label">{{ t('profile.email') }}</span>
            <span class="value mono">{{ auth.user?.email ?? '--' }}</span>
          </div>
          <div class="info-row">
            <span class="label">UID</span>
            <span class="value mono">{{ auth.user?.id || '--' }}</span>
          </div>
          <div class="info-row">
            <span class="label">{{ t('profile.nickname') }}</span>
            <div class="value">
              <template v-if="!editingNickname">
                <span>{{ displayName }}</span>
                <button type="button" class="link-btn" @click="startEditNickname">{{ t('profile.edit') }}</button>
              </template>
              <template v-else>
                <input v-model="nicknameInput" type="text" class="inline-input" />
                <button type="button" class="link-btn" @click="saveNickname">{{ t('profile.save') }}</button>
              </template>
            </div>
          </div>
          <div class="info-row">
            <span class="label">{{ t('profile.state') }}</span>
            <span class="value" :class="{ pending: isPendingActivation }">{{ stateLabel }}</span>
          </div>
          <div class="info-row">
            <span class="label">{{ t('profile.level') }}</span>
            <span class="value">Lv.{{ auth.user?.level ?? 0 }}</span>
          </div>
          <div class="info-row">
            <span class="label">{{ t('profile.registerTime') }}</span>
            <span class="value">{{ registerTime }}</span>
          </div>
        </div>

        <div v-if="isPendingActivation" class="activate-banner" role="alert">
          {{ t('profile.activateBanner') }}
        </div>

        <button class="logout-btn" type="button" @click="auth.logout()">{{ t('profile.logout') }}</button>
      </div>

      <!-- 修改密码 -->
      <div class="profile-card">
        <h3 class="card-title">{{ t('profile.changePassword') }}</h3>
        <div class="form-stack">
          <input v-model="passwordForm.oldPassword" type="password" class="input" :placeholder="t('profile.oldPassword')" />
          <input v-model="passwordForm.newPassword" type="password" class="input" :placeholder="t('profile.newPassword')" />
          <input v-model="passwordForm.confirmPassword" type="password" class="input" :placeholder="t('profile.confirmPassword')" />
          <button
            type="button"
            class="btn-primary"
            :disabled="changingPassword || !passwordForm.oldPassword || !passwordForm.newPassword || passwordForm.newPassword !== passwordForm.confirmPassword"
            @click="submitChangePassword"
          >
            {{ changingPassword ? t('common.loading') : t('profile.changePassword') }}
          </button>
        </div>
      </div>

      <!-- API Keys -->
      <div class="profile-card">
        <div class="card-header">
          <h3 class="card-title">{{ t('profile.apiKeys') }}</h3>
          <button type="button" class="btn-secondary" @click="handleCreateApiKey">{{ t('profile.createApiKey') }}</button>
        </div>

        <div v-if="createdKey" class="key-secret-banner">
          <p class="secret-hint">{{ t('profile.apiKeyCreated') }}</p>
          <div class="secret-row">
            <span class="secret-label">Key:</span>
            <span class="secret-value">{{ createdKey.kid }}</span>
          </div>
          <div class="secret-row">
            <span class="secret-label">Secret:</span>
            <span class="secret-value">{{ createdKey.secret }}</span>
            <button type="button" class="link-btn" @click="copySecret">{{ t('assets.copyAddress') }}</button>
          </div>
        </div>

        <div v-if="loadingApiKeys" class="empty">{{ t('common.loading') }}</div>
        <ul v-else-if="apiKeys.length > 0" class="key-list">
          <li v-for="key in apiKeys" :key="key.id" class="key-item">
            <div>
              <div class="key-kid">{{ key.kid }}</div>
              <div class="key-meta">{{ key.algorithm }} · {{ formatTime(key.createdAt) }}</div>
            </div>
            <button type="button" class="delete-btn" @click="profile.removeApiKey(key.id)">{{ t('common.delete') }}</button>
          </li>
        </ul>
        <div v-else class="empty">{{ t('profile.noApiKeys') }}</div>
      </div>

      <!-- 活动记录 -->
      <div class="profile-card">
        <h3 class="card-title">{{ t('profile.activity') }}</h3>
        <div v-if="loadingActivities" class="empty">{{ t('common.loading') }}</div>
        <ul v-else-if="activities.length > 0" class="activity-list">
          <li v-for="item in activities" :key="item.id" class="activity-item">
            <span class="activity-topic">{{ item.topic }}</span>
            <span v-if="item.result" class="activity-result" :class="item.result">{{ item.result }}</span>
            <span class="activity-time">{{ formatTime(item.createdAt) }}</span>
          </li>
        </ul>
        <div v-else class="empty">{{ t('profile.noActivity') }}</div>
      </div>
    </div>

    <div v-else class="profile-card">
      <p class="guest-text">{{ t('profile.notLoggedIn') }}</p>
      <div class="guest-actions">
        <router-link class="primary-btn" :to="localePath('/auth/login')">{{ t('profile.goLogin') }}</router-link>
        <router-link class="ghost-btn" :to="localePath('/auth/register')">{{ t('profile.registerAccount') }}</router-link>
      </div>
    </div>
  </div>
</template>

<style scoped>
.profile-page {
  max-width: 720px;
  margin: 0 auto;
  padding: 32px 20px 64px;
}

.page-title {
  margin: 0 0 24px;
  font-size: 26px;
  color: var(--color-text);
}

.profile-layout {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.profile-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  background: var(--color-bg-panel);
}

.avatar {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: linear-gradient(135deg, #4f8cff, #7b5cff);
  color: #fff;
  font-size: 28px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  align-self: center;
}

.profile-info {
  width: 100%;
  max-width: 420px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-self: center;
}

.info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 14px;
  gap: 12px;
}

.label {
  color: var(--color-text-tertiary);
  flex-shrink: 0;
}

.value {
  color: var(--color-text);
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.value.mono {
  font-family: var(--font-mono);
}

.value.pending {
  color: #f4c542;
}

.inline-input {
  width: 140px;
  height: 28px;
  padding: 0 8px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-bg);
  color: var(--color-text);
  font-size: 13px;
}

.link-btn {
  background: transparent;
  border: none;
  color: var(--color-accent);
  font-size: 12px;
  cursor: pointer;
  padding: 0;
}

.activate-banner {
  width: 100%;
  max-width: 420px;
  padding: 12px 16px;
  border-radius: var(--radius-md);
  border: 1px solid rgba(244, 197, 66, 0.4);
  background: rgba(244, 197, 66, 0.08);
  color: #f4c542;
  font-size: 13px;
  line-height: 1.6;
  align-self: center;
}

.logout-btn {
  align-self: center;
  height: 38px;
  padding: 0 24px;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 13px;
  cursor: pointer;
  transition:
    color 0.15s,
    border-color 0.15s;
}

.logout-btn:hover {
  color: var(--color-down);
  border-color: var(--color-down);
}

.card-title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--color-text);
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.form-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.input {
  height: 40px;
  padding: 0 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-bg);
  color: var(--color-text);
  font-size: 14px;
  outline: none;
}

.input:focus {
  border-color: var(--color-accent);
}

.btn-primary,
.btn-secondary {
  height: 40px;
  padding: 0 16px;
  border-radius: var(--radius-md);
  font-size: 14px;
  font-weight: 600;
  border: none;
  cursor: pointer;
  transition: opacity 0.15s;
}

.btn-primary {
  background: var(--color-accent);
  color: #000;
}

.btn-secondary {
  background: var(--color-bg-hover);
  color: var(--color-text);
  border: 1px solid var(--color-border);
}

.btn-primary:disabled,
.btn-secondary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.key-secret-banner {
  padding: 12px;
  background: rgba(0, 212, 170, 0.08);
  border: 1px dashed var(--color-accent);
  border-radius: var(--radius-md);
}

.secret-hint {
  margin: 0 0 8px;
  font-size: 12px;
  color: var(--color-text-secondary);
}

.secret-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  word-break: break-all;
  margin-bottom: 6px;
}

.secret-label {
  color: var(--color-text-tertiary);
  flex-shrink: 0;
}

.secret-value {
  font-family: var(--font-mono);
  color: var(--color-text);
  flex: 1;
}

.key-list,
.activity-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.key-item,
.activity-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px;
  background: var(--color-bg);
  border-radius: var(--radius-md);
  font-size: 13px;
}

.key-kid {
  font-family: var(--font-mono);
  color: var(--color-text);
  margin-bottom: 4px;
}

.key-meta {
  color: var(--color-text-tertiary);
  font-size: 12px;
}

.delete-btn {
  background: transparent;
  border: 1px solid var(--color-down);
  color: var(--color-down);
  padding: 4px 10px;
  border-radius: var(--radius-sm);
  font-size: 12px;
  cursor: pointer;
}

.activity-topic {
  color: var(--color-text);
  text-transform: capitalize;
}

.activity-result {
  padding: 2px 8px;
  border-radius: var(--radius-sm);
  font-size: 12px;
  background: var(--color-bg-hover);
}

.activity-result.success {
  color: var(--color-up);
}

.activity-result.failed {
  color: var(--color-down);
}

.activity-time {
  color: var(--color-text-tertiary);
  font-family: var(--font-mono);
  font-size: 12px;
}

.empty {
  text-align: center;
  padding: 24px;
  color: var(--color-text-secondary);
  font-size: 13px;
}

.guest-text {
  margin: 0;
  font-size: 14px;
  color: var(--color-text-secondary);
  text-align: center;
}

.guest-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
}

.primary-btn,
.ghost-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 38px;
  padding: 0 20px;
  border-radius: var(--radius-md);
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
}

.primary-btn {
  background: var(--color-accent);
  color: #fff;
}

.ghost-btn {
  border: 1px solid var(--color-border-strong);
  color: var(--color-text);
}
</style>
