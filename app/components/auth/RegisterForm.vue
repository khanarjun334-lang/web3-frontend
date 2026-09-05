<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { getIdentityConfig, validatePassword, type PasswordStrength } from '~/api/auth'
import { apiErrorI18nKey } from '~/api/http'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'

/**
 * 注册表单（页面壳与全局弹窗共用）。
 * 注册成功后展示「激活邮件已发送」提示卡（registered 态），
 * emit('goLogin') 交由宿主决定去向（页面跳转 / 弹窗切登录）。
 */
const emit = defineEmits<{
  (e: 'goLogin'): void
}>()

const { t } = useI18n()

const auth = useAuthStore()

const form = reactive({
  email: '',
  password: '',
  confirm: '',
})

const error = ref('')
const submitting = ref(false)
const registered = ref(false)

const identityConfig = ref<{ regexp: RegExp | null; minLength: number }>({ regexp: null, minLength: 6 })

const passwordLabel = computed(() => t('auth.passwordMin', { min: identityConfig.value.minLength }))

onMounted(async () => {
  try {
    const cfg = await getIdentityConfig()
    if (cfg.password_regexp) {
      try {
        identityConfig.value.regexp = new RegExp(cfg.password_regexp)
      } catch {
        // 后端下发非法正则时回退默认校验，避免表单崩溃
      }
    }
    if (cfg.password_min_length && cfg.password_min_length > 0) {
      identityConfig.value.minLength = cfg.password_min_length
    }
  } catch {
    // 失败后使用默认前端校验
  }
})

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const strength = ref<PasswordStrength | null>(null)
const strengthLoading = ref(false)
let strengthTimer: ReturnType<typeof setTimeout> | null = null

onBeforeUnmount(() => {
  if (strengthTimer) clearTimeout(strengthTimer)
})

function onPasswordInput() {
  strength.value = null
  if (strengthTimer) clearTimeout(strengthTimer)
  if (!form.password) return
  strengthTimer = setTimeout(async () => {
    strengthLoading.value = true
    try {
      strength.value = await validatePassword(form.password)
    } catch {
      strength.value = null
    } finally {
      strengthLoading.value = false
    }
  }, 400)
}

const strengthBarLevel = computed(() => {
  const score = strength.value?.score ?? 0
  if (score >= 70) return 3
  if (score >= 40) return 2
  if (score > 0) return 1
  return 0
})

const strengthTextKey = computed(() => {
  switch (strength.value?.level) {
    case 'strong':
      return 'auth.strengthStrong'
    case 'medium':
      return 'auth.strengthMedium'
    case 'weak':
      return 'auth.strengthWeak'
    default:
      return ''
  }
})

async function onSubmit() {
  if (submitting.value) return
  error.value = ''
  if (!form.email || !EMAIL_RE.test(form.email)) {
    error.value = t('auth.emailInvalid')
    return
  }
  if (form.password.length < identityConfig.value.minLength) {
    error.value = t('auth.passwordMinShort', { min: identityConfig.value.minLength })
    return
  }
  if (identityConfig.value.regexp && !identityConfig.value.regexp.test(form.password)) {
    error.value = t('auth.passwordFormatInvalid')
    return
  }
  if (form.password !== form.confirm) {
    error.value = t('auth.passwordMismatch')
    return
  }
  submitting.value = true
  try {
    await auth.register({ email: form.email, password: form.password })
    registered.value = true
  } catch (e) {
    error.value = t(apiErrorI18nKey(e))
  } finally {
    submitting.value = false
  }
}

function goToLogin() {
  emit('goLogin')
}
</script>

<template>
  <div v-if="registered" class="registered-body" data-testid="register-done">
    <p class="register-tip">{{ t('auth.activateTip') }}</p>
    <p class="register-email">{{ form.email }}</p>
    <p class="register-sub">{{ t('auth.activateSub') }}</p>
    <AppButton variant="primary" size="lg" block @click="goToLogin">
      {{ t('auth.goLoginAfterRegister') }}
    </AppButton>
  </div>

  <form v-else class="auth-form" data-testid="register-form" @submit.prevent="onSubmit">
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
      autocomplete="new-password"
      :label="passwordLabel"
      @input="onPasswordInput"
    >
      <template v-if="strengthTextKey" #suffix>
        <span class="strength-line" aria-live="polite">
          <span class="strength-bars">
            <span
              v-for="n in 3"
              :key="n"
              class="strength-bar"
              :class="{ filled: n <= strengthBarLevel, [`lv${strengthBarLevel}`]: true }"
            />
          </span>
          <span class="strength-text" :class="`text-lv${strengthBarLevel}`">
            {{ t(strengthTextKey) }}
          </span>
        </span>
      </template>
    </AppInput>

    <AppInput
      v-model="form.confirm"
      type="password"
      name="confirm"
      autocomplete="new-password"
      :label="t('auth.confirmPassword')"
    />

    <p v-if="error" class="form-error" role="alert">{{ error }}</p>

    <AppButton variant="primary" size="lg" block type="submit" :loading="submitting">
      {{ submitting ? t('auth.registering') : t('auth.register') }}
    </AppButton>

    <p class="auth-switch">
      {{ t('auth.hasAccount') }}
      <button type="button" class="switch-link" @click="emit('goLogin')">
        {{ t('auth.loginNow') }}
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

.form-error {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-negative);
}

.registered-body {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.register-tip {
  margin: 0;
  font-size: var(--text-body);
  color: var(--color-text-primary);
}

.register-email {
  margin: 0;
  padding: var(--space-3);
  border-radius: var(--radius-field);
  background: var(--color-surface-input);
  font-family: var(--font-mono);
  color: var(--color-text-primary);
  word-break: break-all;
}

.register-sub {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
  line-height: var(--leading-normal);
}

/* 底部切换行：divider 落点，与登录弹窗一致 */
.auth-switch {
  margin: var(--space-2) 0 0;
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-border);
  text-align: center;
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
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

/* ---------- 强度计（沿用原注册页规格） ---------- */
.strength-line {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  white-space: nowrap;
}

.strength-bars {
  display: inline-flex;
  gap: 2px;
}

.strength-bar {
  width: 12px;
  height: 4px;
  border-radius: 2px;
  background: var(--color-border);
  transition: background-color var(--motion-fast) var(--ease-standard);
}

.strength-bar.filled.lv1 { background: var(--color-negative); }
.strength-bar.filled.lv2 { background: var(--color-warning); }
.strength-bar.filled.lv3 { background: var(--color-positive); }

.strength-text {
  font-size: var(--text-caption);
  color: var(--color-text-muted);
}

.strength-text.text-lv1 { color: var(--color-negative); }
.strength-text.text-lv2 { color: var(--color-warning); }
.strength-text.text-lv3 { color: var(--color-positive); }
</style>
