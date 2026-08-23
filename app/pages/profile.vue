<script setup lang="ts">
import { computed } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { formatTime } from '@/utils/format'

definePageMeta({ title: '个人中心' })

const { t } = useI18n()
const localePath = useLocalePath()

const auth = useAuthStore()

const displayName = computed(() => auth.user?.nickname ?? auth.user?.username ?? '--')
const registerTime = computed(() =>
  auth.user ? formatTime(auth.user.createdAt) : '--',
)
</script>

<template>
  <div class="profile-page">
    <h1 class="page-title">{{ t('profile.title') }}</h1>

    <div v-if="auth.isAuthenticated" class="profile-card">
      <div class="avatar">{{ displayName.slice(0, 1).toUpperCase() }}</div>
      <div class="profile-info">
        <div class="info-row">
          <span class="label">{{ t('profile.username') }}</span>
          <span class="value">{{ auth.user?.username ?? '--' }}</span>
        </div>
        <div class="info-row">
          <span class="label">{{ t('profile.nickname') }}</span>
          <span class="value">{{ displayName }}</span>
        </div>
        <div class="info-row">
          <span class="label">{{ t('profile.registerTime') }}</span>
          <span class="value">{{ registerTime }}</span>
        </div>
      </div>
      <button class="logout-btn" type="button" @click="auth.logout()">{{ t('profile.logout') }}</button>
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
  max-width: 680px;
  margin: 0 auto;
  padding: 32px 20px 64px;
}

.page-title {
  margin: 0 0 24px;
  font-size: 26px;
  color: var(--color-text);
}

.profile-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  padding: 32px 24px;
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
}

.profile-info {
  width: 100%;
  max-width: 360px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.info-row {
  display: flex;
  justify-content: space-between;
  font-size: 14px;
}

.label {
  color: var(--color-text-tertiary);
}

.value {
  color: var(--color-text);
  font-weight: 500;
}

.logout-btn {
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

.guest-text {
  margin: 0;
  font-size: 14px;
  color: var(--color-text-secondary);
}

.guest-actions {
  display: flex;
  gap: 12px;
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