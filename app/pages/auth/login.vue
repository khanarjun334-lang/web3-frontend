<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '~/stores/auth'
import { API_ERROR_CODES, ApiError, apiErrorI18nKey } from '~/api/http'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AuthPanel from '@/components/auth/AuthPanel.vue'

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

const otpStep = ref(false)
const otpCode = ref('')

const error = ref('')
const submitting = ref(false)

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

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
  <AuthPanel :title="t('auth.login')" :description="otpStep ? undefined : t('auth.loginDesc')">
    <form class="auth-form" @submit.prevent="onSubmit">
      <template v-if="!otpStep">
        <AppInput
          v-model.trim="form.email"
          type="email"
          name="email"
          autocomplete="email"
          :label="t('auth.email')"
          :placeholder="t('auth.emailPlaceholder')"
        />

        <AppInput
          v-model="form.password"
          type="password"
          name="password"
          autocomplete="current-password"
          :label="t('auth.password')"
        >
          <template #suffix>
            <NuxtLink class="forgot-link" :to="localePath('/auth/forgot')">
              {{ t('auth.forgotPassword') }}
            </NuxtLink>
          </template>
        </AppInput>
      </template>

      <template v-else>
        <p class="otp-tip" data-testid="otp-tip">{{ t('auth.otpPrompt') }}</p>
        <AppInput
          v-model.trim="otpCode"
          class="otp-input"
          type="text"
          name="otp"
          inputmode="numeric"
          maxlength="6"
          autocomplete="one-time-code"
          :label="t('auth.otpCode')"
        />
      </template>

      <p v-if="error" class="form-error" role="alert" data-testid="login-error">{{ error }}</p>

      <AppButton variant="primary" size="lg" block type="submit" :loading="submitting">
        {{ submitting ? t('auth.loggingIn') : otpStep ? t('auth.loginWithOtp') : t('auth.login') }}
      </AppButton>

      <AppButton v-if="otpStep" variant="ghost" block type="button" @click="backToCredentials">
        {{ t('auth.backToLogin') }}
      </AppButton>
    </form>

    <p class="auth-switch">
      {{ t('auth.noAccount') }}
      <NuxtLink :to="localePath('/auth/register')">{{ t('auth.registerNow') }}</NuxtLink>
    </p>
  </AuthPanel>
</template>

<style scoped>
.auth-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.forgot-link {
  font-size: var(--text-caption);
  color: var(--color-text-muted);
  text-decoration: none;
  transition: color var(--motion-fast) var(--ease-standard);
}

.forgot-link:hover {
  color: var(--color-brand);
}

.otp-tip {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
  line-height: var(--leading-normal);
}

.otp-input :deep(.input-shell input) {
  text-align: center;
  letter-spacing: 6px;
  font-size: var(--text-h3);
}

.form-error {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-negative);
}

.auth-switch {
  margin: 0;
  text-align: center;
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
}

.auth-switch a {
  color: var(--color-brand);
  text-decoration: none;
  font-weight: 600;
}

.auth-switch a:hover {
  text-decoration: underline;
}
</style>
