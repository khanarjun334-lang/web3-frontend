import { computed } from 'vue'

/**
 * 全局登录/注册弹窗状态（useState 跨组件共享）。
 * AuthModal 单例挂在 AppHeader；任何位置 useAuthModal().open('login') 即唤起。
 * 独立页面 /auth/login、/auth/register 保留：401 会话守卫整页跳转与深链仍走页面。
 */
export type AuthModalMode = 'closed' | 'login' | 'register'

export function useAuthModal() {
  const mode = useState<AuthModalMode>('auth-modal-mode', () => 'closed')

  const isOpen = computed(() => mode.value !== 'closed')

  function open(next: Exclude<AuthModalMode, 'closed'>) {
    mode.value = next
  }

  function close() {
    mode.value = 'closed'
  }

  return { mode, isOpen, open, close }
}
