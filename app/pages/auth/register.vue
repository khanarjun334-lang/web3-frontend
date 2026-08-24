<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '~/stores/auth'
import { validatePassword, type PasswordStrength } from '~/api/auth'
import { apiErrorI18nKey } from '~/api/http'

definePageMeta({ layout: 'auth', title: '注册' })

const { t } = useI18n()
const localePath = useLocalePath()

const auth = useAuthStore()
const router = useRouter()

const form = reactive({
  email: '',
  password: '',
  confirm: '',
})

const error = ref('')
const submitting = ref(false)
/** 注册成功后的引导态：新账号需先完成邮箱激活（文档「门槛一」） */
const registered = ref(false)

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/* ---------- 密码强度（后端熵值接口，输入防抖调用） ---------- */
const strength = ref<PasswordStrength | null>(null)
const strengthLoading = ref(false)
let strengthTimer: ReturnType<typeof setTimeout> | null = null

function onPasswordInput() {
  strength.value = null
  if (strengthTimer) clearTimeout(strengthTimer)
  if (!form.password) return
  strengthTimer = setTimeout(async () => {
    strengthLoading.value = true
    try {
      strength.value = await validatePassword(form.password)
    } catch {
      // 强度接口失败不影响注册流程，仅隐藏提示条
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
    await auth.register({ email: form.email, password: form.password })
    registered.value = true
  } catch (e) {
    error.value = t(apiErrorI18nKey(e))
  } finally {
    submitting.value = false
  }
}

function goToLogin() {
  router.push(localePath('/auth/login'))
}
</script>

<template>
  <div class="auth-card">
    <template v-if="registered">
      <h1 class="auth-title">{{ t('auth.registerDone') }}</h1>
      <p class="register-tip">{{ t('auth.activateTip') }}</p>
      <p class="register-email">{{ form.email }}</p>
      <p class="register-sub">{{ t('auth.activateSub') }}</p>
      <button class="submit-btn" type="button" @click="goToLogin">
        {{ t('auth.goLoginAfterRegister') }}
      </button>
    </template>

    <template v-else>
      <h1 class="auth-title">{{ t('auth.register') }}</h1>
      <p class="auth-desc">{{ t('auth.registerDesc') }}</p>

      <form class="auth-form" @submit.prevent="onSubmit">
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
          <span class="field-label">{{ t('auth.passwordMin') }}</span>
          <input
            v-model="form.password"
            class="field-input"
            type="password"
            autocomplete="new-password"
            @input="onPasswordInput"
          />
          <span v-if="strengthTextKey" class="strength-line">
            <span class="strength-bars">
              <i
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
    </template>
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

/* 注册成功引导态 */
.register-tip {
  margin: 8px 0 12px;
  font-size: 14px;
  color: var(--color-text);
}

.register-email {
  margin: 0 0 12px;
  padding: 10px 12px;
  border-radius: var(--radius-md);
  background: var(--color-bg);
  border: 1px dashed var(--color-border-strong);
  color: var(--color-accent);
  font-family: var(--font-mono);
  font-size: 13px;
  text-align: center;
}

.register-sub {
  margin: 0 0 20px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--color-text-secondary);
}

/* 密码强度条 */
.strength-line {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 2px;
}

.strength-bars {
  display: flex;
  gap: 4px;
}

.strength-bar {
  width: 28px;
  height: 4px;
  border-radius: 2px;
  background: var(--color-border);
}

.strength-bar.filled.lv1 {
  background: var(--color-down);
}

.strength-bar.filled.lv2 {
  background: #f4c542;
}

.strength-bar.filled.lv3 {
  background: var(--color-up);
}

.strength-text {
  font-size: 12px;
  color: var(--color-text-secondary);
}

.strength-text.text-lv1 {
  color: var(--color-down);
}

.strength-text.text-lv2 {
  color: #f4c542;
}

.strength-text.text-lv3 {
  color: var(--color-up);
}
</style>
