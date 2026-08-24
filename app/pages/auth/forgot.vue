<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { confirmPasswordReset, sendPasswordResetCode } from '~/api/auth'
import { apiErrorI18nKey } from '~/api/http'

definePageMeta({ layout: 'auth', title: '找回密码' })

const { t } = useI18n()
const localePath = useLocalePath()
const router = useRouter()

type Step = 'email' | 'reset' | 'done'
const step = ref<Step>('email')
const email = ref('')
const form = reactive({
  code: '',
  password: '',
  confirm: '',
})
const error = ref('')
const submitting = ref(false)

function goLogin() {
  router.push(localePath('/auth/login'))
}

async function sendCode() {
  if (submitting.value) return
  error.value = ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value)) {
    error.value = t('auth.emailInvalid')
    return
  }
  submitting.value = true
  try {
    // 后端无论邮箱是否存在都返回 201，提示统一为防枚举文案
    await sendPasswordResetCode(email.value)
    step.value = 'reset'
  } catch (e) {
    error.value = t(apiErrorI18nKey(e))
  } finally {
    submitting.value = false
  }
}

async function submitReset() {
  if (submitting.value) return
  error.value = ''
  if (!form.code.trim()) {
    error.value = t('errors.otpFormat')
    return
  }
  if (form.password.length < 6) {
    error.value = t('auth.passwordMinShort')
    return
  }
  if (form.password !== form.confirm) {
    error.value = t('auth.passwordMismatch')
    return
  }
  submitting.value = true
  try {
    await confirmPasswordReset({ email: email.value, code: form.code.trim(), newPassword: form.password })
    step.value = 'done'
  } catch (e) {
    error.value = t(apiErrorI18nKey(e))
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="auth-card">
    <template v-if="step === 'email'">
      <h1 class="auth-title">{{ t('auth.forgotTitle') }}</h1>
      <p class="auth-desc">{{ t('auth.forgotDesc') }}</p>

      <form class="auth-form" @submit.prevent="sendCode">
        <label class="field">
          <span class="field-label">{{ t('auth.email') }}</span>
          <input
            v-model.trim="email"
            class="field-input"
            type="email"
            name="email"
            autocomplete="email"
            :placeholder="t('auth.emailPlaceholder')"
          />
        </label>

        <p v-if="error" class="form-error" role="alert">{{ error }}</p>

        <button class="submit-btn" type="submit" :disabled="submitting">
          {{ submitting ? t('auth.sending') : t('auth.sendCode') }}
        </button>
      </form>
    </template>

    <template v-else-if="step === 'reset'">
      <h1 class="auth-title">{{ t('auth.resetTitle') }}</h1>
      <p class="auth-desc">{{ t('auth.codeSentTip', { email }) }}</p>

      <form class="auth-form" @submit.prevent="submitReset">
        <label class="field">
          <span class="field-label">{{ t('auth.emailCode') }}</span>
          <input v-model.trim="form.code" class="field-input otp-input" type="text" inputmode="numeric" maxlength="8" />
        </label>

        <label class="field">
          <span class="field-label">{{ t('auth.newPassword') }}</span>
          <input v-model="form.password" class="field-input" type="password" autocomplete="new-password" />
        </label>

        <label class="field">
          <span class="field-label">{{ t('auth.confirmNewPassword') }}</span>
          <input v-model="form.confirm" class="field-input" type="password" autocomplete="new-password" />
        </label>

        <p v-if="error" class="form-error" role="alert">{{ error }}</p>

        <button class="submit-btn" type="submit" :disabled="submitting">
          {{ submitting ? t('auth.resetting') : t('auth.resetSubmit') }}
        </button>

        <button class="link-btn" type="button" @click="step = 'email'">
          {{ t('auth.resendEditEmail') }}
        </button>
      </form>
    </template>

    <template v-else>
      <h1 class="auth-title">{{ t('auth.resetDone') }}</h1>
      <p class="auth-desc">{{ t('auth.resetDoneTip') }}</p>
      <button class="submit-btn" type="button" @click="goLogin">
        {{ t('auth.goLoginAfterRegister') }}
      </button>
    </template>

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
  line-height: 1.7;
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

.otp-input {
  letter-spacing: 4px;
  text-align: center;
  font-size: 16px;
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

.link-btn {
  border: none;
  background: none;
  font-size: 13px;
  color: var(--color-text-secondary);
  cursor: pointer;
  text-decoration: underline;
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
