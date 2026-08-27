<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '~/stores/auth'
import { API_ERROR_CODES, ApiError, apiErrorI18nKey } from '~/api/http'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'

/**
 * 登录表单（页面壳与全局弹窗共用）。
 * - 传入 redirect：成功后整页跳转该路径（页面壳场景，还原 query.redirect 语义）
 * - 未传 redirect：成功后 emit('success')（弹窗场景由宿主决定收尾）
 * - emit('switch')：宿主提供「去注册」入口
 */
const props = defineProps<{
  redirect?: string
}>()

const emit = defineEmits<{
  (e: 'success'): void
  (e: 'switch'): void
  (e: 'submittingChange', value: boolean): void
}>()

const { t } = useI18n()
const localePath = useLocalePath()

const auth = useAuthStore()
const router = useRouter()

const form = reactive({
  email: '',
  password: '',
})

const otpStep = ref(false)
const otpCode = ref('')

const error = ref('')
const submitting = ref(false)

// 弹窗宿主据此在提交中禁用关闭
watch(submitting, (v) => emit('submittingChange', v))

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

async function doLogin(otp?: string) {
  await auth.login(form, otp)
  if (props.redirect) {
    await router.push(props.redirect)
    return
  }
  emit('success')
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
  <form class="auth-form" data-testid="login-form" @submit.prevent="onSubmit">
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

    <p class="auth-switch">
      {{ t('auth.noAccount') }}
      <button type="button" class="switch-link" @click="emit('switch')">
        {{ t('auth.registerNow') }}
      </button>
    </p>
  </form>
</template>

<style scoped>
.auth-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

/* 底部切换行：divider 落点，避免裸文本飘在面板底 */
.auth-switch {
  margin: var(--space-2) 0 0;
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-border);
  text-align: center;
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
}

.forgot-link {
  font-size: var(--text-caption);
  color: var(--color-text-secondary);
  font-weight: 500;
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

.switch-link {
  border: none;
  background: none;
  padding: 0;
  font: inherit;
  color: var(--color-brand);
  font-weight: 600;
  cursor: pointer;
}

.switch-link:hover {
  text-decoration: underline;
}
</style>
