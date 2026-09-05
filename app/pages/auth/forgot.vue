<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { confirmPasswordReset, sendPasswordResetCode } from '~/api/auth'
import { apiErrorI18nKey } from '~/api/http'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AuthPanel from '@/components/auth/AuthPanel.vue'

definePageMeta({ layout: 'auth', title: 'Forgot Password' })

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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function goLogin() {
  router.push(localePath('/auth/login'))
}

async function sendCode() {
  if (submitting.value) return
  error.value = ''
  if (!EMAIL_RE.test(email.value)) {
    error.value = t('auth.emailInvalid')
    return
  }
  submitting.value = true
  try {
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

const panelTitle = computed(() => {
  if (step.value === 'done') return t('auth.resetDone')
  if (step.value === 'reset') return t('auth.resetTitle')
  return t('auth.forgotTitle')
})
</script>

<template>
  <AuthPanel
    :title="panelTitle"
    :description="step === 'email' ? t('auth.forgotDesc') : step === 'reset' ? t('auth.codeSentTip', { email }) : t('auth.resetDoneTip')"
  >
    <form v-if="step === 'email'" class="auth-form" @submit.prevent="sendCode">
      <AppInput
        v-model.trim="email"
        type="email"
        name="email"
        autocomplete="email"
        :label="t('auth.email')"
        :placeholder="t('auth.emailPlaceholder')"
      />

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <AppButton variant="primary" size="lg" block type="submit" :loading="submitting">
        {{ submitting ? t('auth.sending') : t('auth.sendCode') }}
      </AppButton>
    </form>

    <form v-else-if="step === 'reset'" class="auth-form" @submit.prevent="submitReset">
      <AppInput
        v-model.trim="form.code"
        type="text"
        name="code"
        inputmode="numeric"
        maxlength="8"
        :label="t('auth.emailCode')"
      />

      <AppInput
        v-model="form.password"
        type="password"
        name="password"
        autocomplete="new-password"
        :label="t('auth.newPassword')"
      />

      <AppInput
        v-model="form.confirm"
        type="password"
        name="confirm"
        autocomplete="new-password"
        :label="t('auth.confirmNewPassword')"
      />

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <AppButton variant="primary" size="lg" block type="submit" :loading="submitting">
        {{ submitting ? t('auth.resetting') : t('auth.resetSubmit') }}
      </AppButton>

      <AppButton variant="ghost" block type="button" @click="step = 'email'">
        {{ t('auth.resendEditEmail') }}
      </AppButton>
    </form>

    <div v-else class="auth-form">
      <AppButton variant="primary" size="lg" block @click="goLogin">
        {{ t('auth.goLoginAfterRegister') }}
      </AppButton>
    </div>

    <p class="auth-switch">
      {{ t('auth.hasAccount') }}
      <NuxtLink :to="localePath('/auth/login')">{{ t('auth.loginNow') }}</NuxtLink>
    </p>
  </AuthPanel>
</template>

<style scoped>
.auth-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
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
