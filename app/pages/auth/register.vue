<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '~/stores/auth'

definePageMeta({ layout: 'auth', title: '注册' })

const { t } = useI18n()
const localePath = useLocalePath()

const auth = useAuthStore()
const router = useRouter()

const form = reactive({
  username: '',
  password: '',
  confirm: '',
})

const error = ref('')
const submitting = ref(false)

async function onSubmit() {
  if (submitting.value) return
  error.value = ''
  if (form.password !== form.confirm) {
    error.value = t('auth.passwordMismatch')
    return
  }
  submitting.value = true
  try {
    await auth.register({ username: form.username, password: form.password })
    router.push(localePath('/'))
  } catch (e) {
    error.value = e instanceof Error ? e.message : t('auth.registerFailed')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="auth-card">
    <h1 class="auth-title">{{ t('auth.register') }}</h1>
    <p class="auth-desc">{{ t('auth.registerDesc') }}</p>

    <form class="auth-form" @submit.prevent="onSubmit">
      <label class="field">
        <span class="field-label">{{ t('auth.username') }}</span>
        <input v-model.trim="form.username" class="field-input" type="text" autocomplete="username" />
      </label>

      <label class="field">
        <span class="field-label">{{ t('auth.passwordMin') }}</span>
        <input v-model="form.password" class="field-input" type="password" autocomplete="new-password" />
      </label>

      <label class="field">
        <span class="field-label">{{ t('auth.confirmPassword') }}</span>
        <input v-model="form.confirm" class="field-input" type="password" autocomplete="new-password" />
      </label>

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <button class="submit-btn" type="submit" :disabled="submitting">
        {{ submitting ? t('auth.registering') : t('auth.register') }}
      </button>
    </form>

    <p class="auth-switch">
      {{ t('auth.hasAccount') }}
      <router-link :to="localePath('/auth/login')">{{ t('auth.loginNow') }}</router-link>
    </p>
  </div>
</template>

<style scoped>
.auth-card {
  width: min(100%, 380px);
  padding: 32px 28px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  background: var(--color-bg-panel);
}

.auth-title {
  margin: 0 0 8px;
  font-size: 24px;
  color: var(--color-text);
}

.auth-desc {
  margin: 0 0 24px;
  font-size: 13px;
  color: var(--color-text-secondary);
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 13px;
  color: var(--color-text-secondary);
}

.field-input {
  height: 40px;
  padding: 0 12px;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border-strong);
  background: var(--color-bg);
  color: var(--color-text);
  font-size: 14px;
  outline: none;
  transition: border-color 0.15s;
}

.field-input:focus {
  border-color: var(--color-accent);
}

.form-error {
  margin: 0;
  font-size: 13px;
  color: var(--color-down);
}

.submit-btn {
  height: 42px;
  border: none;
  border-radius: var(--radius-md);
  background: var(--color-accent);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.15s;
}

.submit-btn:hover {
  opacity: 0.88;
}

.submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.auth-switch {
  margin: 20px 0 0;
  text-align: center;
  font-size: 13px;
  color: var(--color-text-secondary);
}

.auth-switch a {
  color: var(--color-accent);
  text-decoration: none;
}

.auth-switch a:hover {
  text-decoration: underline;
}
</style>