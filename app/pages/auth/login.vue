<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '~/stores/auth'
import { API_ERROR_CODES, ApiError, apiErrorI18nKey } from '~/api/http'

definePageMeta({ layout: 'auth', title: '登录' })

const { t } = useI18n()
const localePath = useLocalePath()

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const form = reactive({
  email: '',
  password: '',
})

/** 两步验证状态：凭据正确但账号开启 OTP 时进入验证码步骤 */
const otpStep = ref(false)
const otpCode = ref('')

const error = ref('')
const submitting = ref(false)

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** 登录成功后回跳来源页；仅接受站内相对路径，防外域跳转 */
function safeRedirect(): string {
  const raw = route.query.redirect
  if (typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//')) return raw
  return localePath('/')
}

async function doLogin(otp?: string) {
  await auth.login(form, otp)
  router.push(safeRedirect())
}

async function onSubmit() {
  if (submitting.value) return
  error.value = ''
  if (!otpStep.value && (!form.email || !EMAIL_RE.test(form.email))) {
    error.value = t('auth.emailInvalid')
    return
  }
  submitting.value = true
  try {
    if (otpStep.value) {
      if (!/^\d{6}$/.test(otpCode.value)) {
        error.value = t('errors.otpFormat')
        return
      }
      await doLogin(otpCode.value)
    } else {
      await doLogin()
    }
  } catch (e) {
    // 凭据正确但账号开启两步验证：切换到验证码输入，不提示密码错误
    if (e instanceof ApiError && e.has(API_ERROR_CODES.missingOtp)) {
      otpStep.value = true
      otpCode.value = ''
    } else {
      error.value = t(apiErrorI18nKey(e))
    }
  } finally {
    submitting.value = false
  }
}

function backToCredentials() {
  otpStep.value = false
  otpCode.value = ''
  error.value = ''
}
</script>

<template>
  <div class="auth-card">
    <h1 class="auth-title">{{ t('auth.login') }}</h1>
    <p class="auth-desc">{{ t('auth.loginDesc') }}</p>

    <form class="auth-form" @submit.prevent="onSubmit">
      <template v-if="!otpStep">
        <label class="field">
          <span class="field-label">{{ t('auth.email') }}</span>
          <input
            v-model.trim="form.email"
            class="field-input"
            type="email"
            name="email"
            autocomplete="email"
            :placeholder="t('auth.emailPlaceholder')"
          />
        </label>

        <label class="field">
          <span class="field-label">{{ t('auth.password') }}</span>
          <input v-model="form.password" class="field-input" type="password" autocomplete="current-password" />
          <router-link class="forgot-link" :to="localePath('/auth/forgot')">
            {{ t('auth.forgotPassword') }}
          </router-link>
        </label>
      </template>

      <template v-else>
        <p class="otp-tip">{{ t('auth.otpPrompt') }}</p>
        <label class="field">
          <span class="field-label">{{ t('auth.otpCode') }}</span>
          <input
            v-model.trim="otpCode"
            class="field-input otp-input"
            type="text"
            inputmode="numeric"
            maxlength="6"
            autocomplete="one-time-code"
          />
        </label>
      </template>

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <button class="submit-btn" type="submit" :disabled="submitting">
        {{ submitting ? t('auth.loggingIn') : otpStep ? t('auth.loginWithOtp') : t('auth.login') }}
      </button>

      <button v-if="otpStep" class="link-btn" type="button" @click="backToCredentials">
        {{ t('auth.backToLogin') }}
      </button>
    </form>

    <p class="auth-switch">
      {{ t('auth.noAccount') }}
      <router-link :to="localePath('/auth/register')">{{ t('auth.registerNow') }}</router-link>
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

.forgot-link {
  align-self: flex-end;
  font-size: 12px;
  color: var(--color-text-tertiary);
  text-decoration: none;
}

.forgot-link:hover {
  color: var(--color-accent);
}

.form-error {
  margin: 0;
  font-size: 13px;
  color: var(--color-down);
}

.otp-tip {
  margin: 0;
  font-size: 13px;
  color: var(--color-text-secondary);
}

.otp-input {
  letter-spacing: 6px;
  text-align: center;
  font-size: 18px;
}

.link-btn {
  border: none;
  background: none;
  font-size: 13px;
  color: var(--color-text-secondary);
  cursor: pointer;
  text-decoration: underline;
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