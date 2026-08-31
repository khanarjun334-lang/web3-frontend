<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { X } from '@lucide/vue'
import LogoMark from '@/components/common/LogoMark.vue'
import LoginForm from '@/components/auth/LoginForm.vue'
import RegisterForm from '@/components/auth/RegisterForm.vue'
import { APP_NAME } from '@/utils/constants'

/**
 * 全局登录/注册弹窗（单例，挂在 AppHeader）。
 * - 状态由 useAuthModal（useState）驱动：任意位置 open('login'|'register')
 * - 登录成功：关闭 + 整页 reload（重建该页数据流，私有面板立即有数据）
 * - 注册成功：弹窗内展示激活提示卡，「去登录」切回登录模式
 * - 提交中不可关闭（防重复提交）
 */
const { t } = useI18n()

const { mode, isOpen, close, open } = useAuthModal()

const submitting = ref(false)
const panelRef = ref<HTMLElement | null>(null)

const title = computed(() =>
  mode.value === 'register' ? t('auth.register') : t('auth.login'),
)

const description = computed(() =>
  mode.value === 'register' ? t('auth.registerDesc') : t('auth.loginDesc'),
)

function requestClose() {
  if (submitting.value) return
  close()
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') requestClose()
}

onMounted(() => {
  document.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown)
})

/** 打开时锁定 body 滚动；关闭时恢复 */
watch(isOpen, (open) => {
  if (typeof document === 'undefined') return
  document.body.style.overflow = open ? 'hidden' : ''
})

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') document.body.style.overflow = ''
})

function onLoginSuccess() {
  submitting.value = false
  close()
  // 整页重建当前路由：与跳页登录等价，终端私有数据（委托/余额）即时就绪
  window.location.reload()
}
</script>

<template>
  <Teleport to="body">
    <Transition name="auth-modal-fade">
      <div
        v-if="isOpen"
        class="auth-modal-backdrop"
        @click.self="requestClose"
      >
        <div
          ref="panelRef"
          class="auth-modal-panel"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
        >
          <!-- 品牌锚点行：logo + 产品名，右侧关闭钮 -->
          <div class="auth-modal-brand">
            <LogoMark :size="22" />
            <span class="brand-name mono-num">{{ APP_NAME }}</span>
            <button
              type="button"
              class="auth-modal-close"
              :aria-label="t('header.close')"
              :disabled="submitting"
              @click="requestClose"
            >
              <X :size="16" aria-hidden="true" />
            </button>
          </div>

          <h2 class="auth-modal-title">{{ title }}</h2>
          <p class="auth-modal-desc">{{ description }}</p>

          <div v-if="mode === 'login'" class="auth-modal-body">
            <LoginForm
              v-if="isOpen"
              @success="onLoginSuccess"
              @switch="open('register')"
              @submitting-change="submitting = $event"
            />
          </div>
          <div v-else class="auth-modal-body">
            <RegisterForm
              v-if="isOpen"
              @go-login="open('login')"
            />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.auth-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-4);
  background: rgba(4, 6, 10, 0.72);
  backdrop-filter: blur(6px);
  overflow-y: auto;
}

.auth-modal-panel {
  position: relative;
  width: min(100%, 400px);
  margin: auto;
  background: var(--color-surface-modal);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-modal);
  box-shadow: var(--shadow-3), inset 0 1px 0 var(--border-highlight);
  padding: var(--space-5) var(--space-6) var(--space-6);
}

/* 品牌锚点行 */
.auth-modal-brand {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: var(--space-6);
  color: var(--color-text-secondary);
}

.brand-name {
  font-size: var(--text-caption);
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.auth-modal-brand .auth-modal-close {
  margin-left: auto;
}

.auth-modal-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  transition:
    color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard);
}

.auth-modal-close:hover {
  color: var(--color-text-primary);
  background: var(--color-surface-hover);
}

.auth-modal-title {
  margin: 0 0 var(--space-2);
  font-family: var(--font-display);
  font-size: var(--text-h1);
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--color-text-primary);
}

.auth-modal-desc {
  margin: 0 0 var(--space-5);
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
  line-height: var(--leading-normal);
}

.auth-modal-body {
  display: flex;
  flex-direction: column;
}

.auth-modal-fade-enter-active,
.auth-modal-fade-leave-active {
  transition: opacity var(--motion-fast) var(--ease-standard);
}

.auth-modal-fade-enter-active .auth-modal-panel,
.auth-modal-fade-leave-active .auth-modal-panel {
  transition: transform var(--motion-fast) var(--ease-standard);
}

.auth-modal-fade-enter-from,
.auth-modal-fade-leave-to {
  opacity: 0;
}

.auth-modal-fade-enter-from .auth-modal-panel,
.auth-modal-fade-leave-to .auth-modal-panel {
  transform: translateY(8px) scale(0.98);
}
</style>
