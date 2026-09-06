<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { APP_NAME, DEFAULT_SYMBOL } from '@/utils/constants'
import { useAuthStore } from '@/stores/auth'
import { saveLocale } from '@/composables/useGeoLocale'
import { useFocusTrap } from '@/composables/useFocusTrap'
import { useNotImplemented } from '@/composables/useNotImplemented'
import AppButton from '@/components/ui/AppButton.vue'
import AppDropdown from '@/components/ui/AppDropdown.vue'
import AppDropdownItem from '@/components/ui/AppDropdownItem.vue'
import AppInput from '@/components/ui/AppInput.vue'
import LogoMark from './LogoMark.vue'
import AuthModal from '@/components/auth/AuthModal.vue'
import { Bell, ChevronDown, Globe, LogOut, Search, Settings, User, X } from '@lucide/vue'
import { Menu as MenuIconData, X as XIconData } from 'lucide'

const route = useRoute()
const auth = useAuthStore()
const authModal = useAuthModal()
const { locale, t } = useI18n()
const switchLocalePath = useSwitchLocalePath()
const localePath = useLocalePath()

const mobileOpen = ref(false)
const drawerPanelRef = ref<HTMLElement | null>(null)
const headerRef = ref<HTMLElement | null>(null)
const searchDummy = ref('')
const openGroup = ref<string | null>(null)
let closeTimer: ReturnType<typeof setTimeout> | null = null

function openNav(label: string) {
  if (closeTimer) clearTimeout(closeTimer)
  openGroup.value = label
}
function scheduleClose() {
  if (closeTimer) clearTimeout(closeTimer)
  closeTimer = setTimeout(() => { openGroup.value = null }, 80)
}
function toggleNav(label: string) {
  openGroup.value = openGroup.value === label ? null : label
}
function closeNav() {
  openGroup.value = null
}

useFocusTrap(drawerPanelRef, mobileOpen, { onEscape: () => (mobileOpen.value = false) })

interface NavChild {
  label: string
  /** 站内路径（placeholder 项无路径，点击走「即将上线」提示） */
  path?: string
  /** 辅助说明（下拉右侧灰字） */
  note?: string
  placeholder?: boolean
}

interface NavGroup {
  label: string
  path?: string
  /** 激活匹配前缀 */
  match?: string
  children?: NavChild[]
}

const navGroups = computed<NavGroup[]>(() => [
  {
    label: t('header.buyNav'),
    children: [
      { label: t('header.quickBuy'), path: '/buy', note: t('header.noteQuickBuy') },
      { label: t('header.swap'), path: '/swap', note: t('header.noteSwap') },
    ],
  },
  { label: t('header.markets'), path: '/markets', match: '/markets' },
  {
    label: t('header.tradeNav'),
    match: '/trade',
    children: [
      { label: t('header.spotNav'), path: `/trade/spot/${DEFAULT_SYMBOL}`, note: t('header.noteSpot') },
      { label: t('header.futuresNav'), path: `/trade/futures/${DEFAULT_SYMBOL}`, note: t('header.noteFutures') },
      { label: t('header.leverageNav'), path: `/trade/margin/${DEFAULT_SYMBOL}`, note: t('header.noteLeverage') },
      { label: t('header.strategyNav'), path: '/trade/strategy', note: t('header.noteStrategy') },
    ],
  },
  {
    label: t('header.financeNav'),
    match: '/finance',
    children: [
      { label: t('header.earn'), path: '/finance/earn', note: t('header.noteEarn') },
      { label: t('header.loans'), path: '/finance/loans', note: t('header.noteLoans') },
      { label: t('header.dualInvestment'), path: '/finance/dual', note: t('header.noteDual') },
    ],
  },
  {
    label: t('header.moreNav'),
    children: [
      { label: t('header.launchpadNav'), path: '/launchpad', note: t('header.launchpadNote') },
      { label: t('header.apiDocs'), path: '/docs/api', note: t('header.noteApiDocs') },
      { label: t('header.announcements'), path: '/announcements', note: t('header.noteAnnouncements') },
      { label: t('header.helpCenter'), path: '/help', note: t('header.noteHelpCenter') },
    ],
  },
])

/** 旧扁平结构供移动抽屉复用（分组平铺） */
function isActive(path: string | undefined, match?: string): boolean {
  if (!path) return false
  if (match) return route.path.includes(match)
  return route.path === path
}

function onChildClick(child: NavChild) {
  if (child.placeholder || !child.path) {
    notImplemented()
    mobileOpen.value = false
    closeNav()
    return
  }
  closeNav()
  void navigateTo(localePath(child.path))
  mobileOpen.value = false
}

const userName = computed(() => auth.user?.nickname ?? auth.user?.username ?? '')

const notImplemented = useNotImplemented()

const LOCALES: { code: 'zh' | 'en'; name: string }[] = [
  { code: 'zh', name: '中文' },
  { code: 'en', name: 'English' },
]

const currentLocale = computed(() => (locale.value === 'en' ? 'EN' : '中'))

async function pickLocale(code: 'zh' | 'en') {
  if (code === locale.value) return
  saveLocale(code)
  const path = switchLocalePath(code)
  if (path) await navigateTo(path)
}

function goLogin() {
  authModal.open('login')
}

function goRegister() {
  authModal.open('register')
}

function onLogout() {
  auth.logout()
  void navigateTo(localePath('/'))
}

watch(
  () => route.path,
  () => {
    mobileOpen.value = false
    closeNav()
  },
)

watch(mobileOpen, (open) => {
  if (process.client) {
    document.body.style.overflow = open ? 'hidden' : ''
  }
})

// 点击外部关闭下拉（捕获全局指针）+ 清理防止泄漏
function onGlobalPointerDown(e: PointerEvent) {
  const target = e.target as Node
  if (headerRef.value && !headerRef.value.contains(target)) closeNav()
}
if (process.client && typeof window !== 'undefined') {
  window.addEventListener('pointerdown', onGlobalPointerDown)
}
onBeforeUnmount(() => {
  if (typeof window !== 'undefined') window.removeEventListener('pointerdown', onGlobalPointerDown)
  if (closeTimer) { clearTimeout(closeTimer); closeTimer = null }
})
</script>

<template>
  <header ref="headerRef" class="app-header">
    <div class="header-inner">
      <div class="header-left">
        <NuxtLink :to="localePath('/')" class="logo">
          <LogoMark :size="28" class="logo-icon" />
          <span class="logo-text">{{ APP_NAME }}</span>
        </NuxtLink>

        <nav class="nav" aria-label="Desktop">
          <template v-for="group in navGroups" :key="group.label">
            <!-- 无子项：直达链接 -->
            <NuxtLink
              v-if="!group.children"
              :to="localePath(group.path ?? '/')"
              class="nav-item"
              :class="{ active: isActive(group.path, group.match) }"
            >
              {{ group.label }}
            </NuxtLink>

            <!-- 有子项：受控单开 + 居中下拉 -->
            <div
              v-else
              class="nav-group"
              :class="{ active: group.match ? isActive(undefined, group.match) : false, 'is-open': openGroup === group.label }"
              @mouseenter="openNav(group.label)"
              @mouseleave="scheduleClose()"
            >
              <button
                type="button"
                class="nav-item nav-trigger"
                :aria-expanded="openGroup === group.label"
                @click="toggleNav(group.label)"
                @focus="openNav(group.label)"
              >
                {{ group.label }}
                <svg class="nav-caret" :class="{ open: openGroup === group.label }" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                  <path d="M2 3.5 L5 6.5 L8 3.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
                </svg>
              </button>
              <div class="nav-dropdown" role="menu" @mouseenter="openNav(group.label)" @mouseleave="scheduleClose()">
                <button
                  v-for="child in group.children"
                  :key="child.label"
                  type="button"
                  class="nav-drop-item"
                  role="menuitem"
                  @click="onChildClick(child)"
                >
                  <span class="drop-label">{{ child.label }}</span>
                  <span v-if="child.note" class="drop-note">{{ child.note }}</span>
                </button>
              </div>
            </div>
          </template>
        </nav>
      </div>

      <div class="header-actions">
        <AppInput
          v-model="searchDummy"
          class="header-search"
          size="sm"
          readonly
          :placeholder="t('header.searchPlaceholder')"
          @click="notImplemented"
        >
          <template #prefix>
            <Search :size="14" />
          </template>
        </AppInput>

        <button
          type="button"
          class="icon-btn"
          :aria-label="t('header.notifications')"
          @click="notImplemented"
        >
          <Bell :size="18" />
        </button>

        <button
          type="button"
          class="icon-btn"
          :aria-label="t('header.settings')"
          @click="notImplemented"
        >
          <Settings :size="18" />
        </button>

        <AppDropdown class="lang-dropdown" align="center">
          <template #trigger>
            <Globe :size="15" />
            <span class="lang-code">{{ currentLocale }}</span>
            <ChevronDown :size="12" />
          </template>
          <AppDropdownItem
            v-for="opt in LOCALES"
            :key="opt.code"
            :class="{ 'is-active': locale === opt.code }"
            @click="pickLocale(opt.code)"
          >
            {{ opt.name }}
          </AppDropdownItem>
        </AppDropdown>

        <template v-if="auth.isAuthenticated">
          <AppDropdown class="user-dropdown" align="end">
            <template #trigger>
              <span class="user-avatar">{{ (userName || 'U').slice(0, 1).toUpperCase() }}</span>
              <span class="user-name">{{ userName || t('header.myAccount') }}</span>
              <ChevronDown :size="12" />
            </template>
            <AppDropdownItem @click="navigateTo(localePath('/profile'))">
              <User :size="14" />
              {{ t('header.profile') }}
            </AppDropdownItem>
            <AppDropdownItem danger @click="onLogout">
              <LogOut :size="14" />
              {{ t('header.logout') }}
            </AppDropdownItem>
          </AppDropdown>
        </template>

        <template v-else>
          <AppButton variant="secondary" size="sm" @click="goLogin">{{ t('header.login') }}</AppButton>
          <AppButton variant="primary" size="sm" @click="goRegister">{{ t('header.signup') }}</AppButton>
        </template>

        <button
          type="button"
          class="icon-btn mobile-menu-btn"
          :aria-label="mobileOpen ? t('header.close') : t('header.menu')"
          :aria-expanded="mobileOpen"
          aria-controls="mobile-drawer"
          @click="mobileOpen = !mobileOpen"
        >
          <CommonMorphIcon :data="mobileOpen ? XIconData : MenuIconData" :size="20" />
        </button>
      </div>
    </div>

    <Transition name="drawer-fade">
      <div
        v-if="mobileOpen"
        class="drawer-backdrop"
        aria-hidden="true"
        @click="mobileOpen = false"
      />
    </Transition>

    <Transition name="drawer-slide">
      <aside
        v-if="mobileOpen"
        id="mobile-drawer"
        ref="drawerPanelRef"
        class="drawer-panel"
        aria-label="Mobile navigation"
      >
        <div class="drawer-header">
          <span class="drawer-title">{{ APP_NAME }}</span>
          <button
            type="button"
            class="icon-btn"
            :aria-label="t('header.close')"
            @click="mobileOpen = false"
          >
            <X :size="20" />
          </button>
        </div>

        <div class="drawer-body">
          <AppInput
            v-model="searchDummy"
            class="drawer-search"
            size="md"
            readonly
            :placeholder="t('header.searchPlaceholder')"
            @click="notImplemented"
          >
            <template #prefix>
              <Search :size="16" />
            </template>
          </AppInput>

          <nav class="drawer-nav" aria-label="Mobile">
            <template v-for="group in navGroups" :key="group.label">
              <!-- 无子项：直达 -->
              <NuxtLink
                v-if="!group.children"
                :to="localePath(group.path ?? '/')"
                class="drawer-link"
                :class="{ active: isActive(group.path, group.match) }"
                @click="mobileOpen = false"
              >
                {{ group.label }}
              </NuxtLink>

              <!-- 分组：组名 + 子项平铺 -->
              <template v-else>
                <span class="drawer-group-label">{{ group.label }}</span>
                <button
                  v-for="child in group.children"
                  :key="child.label"
                  type="button"
                  class="drawer-link drawer-child"
                  @click="onChildClick(child)"
                >
                  {{ child.label }}
                  <span v-if="child.note" class="drawer-child-note">{{ child.note }}</span>
                </button>
              </template>
            </template>
          </nav>

          <div class="drawer-divider" />

          <div class="drawer-lang">
            <span class="drawer-label">{{ t('header.language') }}</span>
            <div class="drawer-lang-options">
              <button
                v-for="opt in LOCALES"
                :key="opt.code"
                type="button"
                class="lang-option"
                :class="{ active: locale === opt.code }"
                @click="pickLocale(opt.code)"
              >
                {{ opt.name }}
              </button>
            </div>
          </div>

          <div class="drawer-divider" />

          <div class="drawer-auth">
            <template v-if="auth.isAuthenticated">
              <NuxtLink
                class="drawer-user"
                :to="localePath('/profile')"
                @click="mobileOpen = false"
              >
                <span class="user-avatar">{{ (userName || 'U').slice(0, 1).toUpperCase() }}</span>
                <span class="user-name">{{ userName || t('header.myAccount') }}</span>
              </NuxtLink>
              <AppButton variant="secondary" block @click="onLogout">
                <LogOut :size="16" />
                {{ t('header.logout') }}
              </AppButton>
            </template>

            <template v-else>
              <AppButton variant="primary" block @click="goRegister">{{ t('header.signup') }}</AppButton>
              <AppButton variant="secondary" block @click="goLogin">{{ t('header.login') }}</AppButton>
            </template>
          </div>
        </div>
      </aside>
    </Transition>

    <AuthModal />
  </header>
</template>

<style scoped>
.app-header {
  height: var(--header-height);
  min-height: var(--header-height);
  background: var(--ink, #080211);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  border-bottom: 1px solid rgba(255, 255, 255, 0.2);
  position: sticky;
  top: 0;
  z-index: var(--z-sticky);
}

/* 全局通栏：所有页面头部等宽铺满，仅保留 16px 极简呼吸，与交易终端对齐 */
.header-inner {
  width: 100%;
  max-width: none;
  margin: 0;
  height: 100%;
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  min-width: 0;
}

.header-left {
  display: flex;
  align-items: center;
  gap: var(--space-6);
  flex: 0 1 auto;
  min-width: 0;
}

.logo {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  text-decoration: none;
  color: var(--color-text-primary);
}

.logo-icon {
  color: var(--color-text-primary);
}

.logo-text {
  font-size: var(--text-body);
  font-weight: 700;
  letter-spacing: -0.2px;
}

.nav {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  flex: 0 1 auto;
  min-width: 0;
}

.nav-item {
  color: var(--color-text-secondary);
  font-size: 13px;
  font-weight: 450;
  letter-spacing: -0.01em;
  padding: 6px var(--space-3);
  border-radius: var(--radius-pill);
  text-decoration: none;
  transition:
    color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard);
  position: relative;
}

.nav-item:hover {
  color: var(--color-text-primary);
  background: rgba(255, 255, 255, 0.06);
}

.nav-item.active {
  color: #FFFFFF;
  background: rgba(255, 255, 255, 0.08);
}

.nav-item.active::after {
  display: none;
}

/* ---------- 平台级下拉导航 ---------- */
.nav-group {
  position: relative;
}

.nav-trigger {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: none;
  background: none;
  font-family: var(--font-base);
  cursor: pointer;
}

.nav-caret {
  opacity: 0.6;
  transition: transform var(--motion-fast) var(--ease-standard);
}

.nav-caret.open {
  transform: rotate(180deg);
}
.nav-group.is-open .nav-caret {
  transform: rotate(180deg);
}

/* 居中下拉：left 50% + translateX(-50%)，单开由 is-open 控制，彻底杜绝多开 */
.nav-dropdown {
  position: absolute;
  top: calc(100% + 8px);
  left: 50%;
  transform: translateX(-50%);
  min-width: 280px;
  background: var(--color-surface-raised);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-field);
  box-shadow: var(--shadow-2);
  padding: var(--space-2);
  display: none;
  z-index: 50;
}

.nav-group.is-open .nav-dropdown {
  display: block;
}

.nav-drop-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  width: 100%;
  appearance: none;
  border: none;
  background: transparent;
  color: var(--color-text-primary);
  font-size: var(--text-sm);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-control);
  cursor: pointer;
  text-align: left;
  transition: background-color var(--motion-fast) var(--ease-standard);
}

.nav-drop-item:hover {
  background: var(--color-surface-hover);
}

.drop-note {
  font-size: var(--text-label);
  color: var(--color-text-muted);
  white-space: nowrap;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex: 0 0 auto;
}

.header-search {
  width: 180px;
}

.icon-btn {
  width: 34px;
  height: 34px;
  border-radius: var(--radius-control);
  border: none;
  background: transparent;
  color: var(--color-text-secondary);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition:
    color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard);
}

.icon-btn:hover {
  color: var(--color-text-primary);
  background: var(--color-surface-hover);
}

.lang-dropdown :deep(.dd-trigger) {
  gap: var(--space-1);
}

.lang-code {
  font-size: var(--text-caption);
  font-weight: 600;
}

.user-dropdown :deep(.dd-trigger) {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding-left: var(--space-1);
}

.user-avatar {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--color-brand-soft);
  color: var(--color-brand);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: var(--text-caption);
  font-weight: 700;
}

.user-name {
  color: var(--color-text-primary);
  font-size: var(--text-sm);
  font-weight: 500;
}

.mobile-menu-btn {
  display: none;
}

/* ---------- Mobile drawer ---------- */
.drawer-backdrop {
  position: fixed;
  inset: 0;
  background: var(--overlay-backdrop);
  z-index: var(--z-modal);
}

.drawer-panel {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(86vw, 320px);
  display: flex;
  flex-direction: column;
  background: var(--color-surface-modal);
  border-left: 1px solid var(--color-border-strong);
  box-shadow: var(--shadow-3);
  z-index: var(--z-modal);
}

.drawer-header {
  flex: 0 0 auto;
  height: var(--header-height);
  padding: 0 var(--space-4);
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--color-border);
}

.drawer-title {
  font-size: var(--text-body);
  font-weight: 700;
  color: var(--color-text-primary);
}

.drawer-body {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.drawer-search {
  width: 100%;
}

.drawer-nav {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.drawer-link {
  display: flex;
  align-items: center;
  padding: var(--space-3);
  border-radius: var(--radius-control);
  color: var(--color-text-secondary);
  font-size: var(--text-body);
  font-weight: 500;
  text-decoration: none;
  transition:
    color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard);
}

.drawer-link:hover {
  color: var(--color-text-primary);
  background: var(--color-surface-hover);
}

.drawer-group-label {
  margin-top: var(--space-3);
  padding: var(--space-1) var(--space-3);
  font-size: var(--text-label);
  color: var(--color-text-muted);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.drawer-child {
  padding-left: var(--space-6);
  justify-content: space-between;
}

.drawer-child-note {
  font-size: var(--text-label);
  color: var(--color-text-muted);
}

.drawer-link.active {
  color: var(--color-text-primary);
  background: var(--color-surface-active);
}

.drawer-divider {
  height: 1px;
  background: var(--color-border);
}

.drawer-label {
  font-size: var(--text-caption);
  color: var(--color-text-muted);
  font-weight: 600;
}

.drawer-lang-options {
  display: flex;
  gap: var(--space-2);
  margin-top: var(--space-2);
}

.lang-option {
  height: 32px;
  padding: 0 var(--space-3);
  border-radius: var(--radius-control);
  border: 1px solid var(--color-border-strong);
  background: transparent;
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
  cursor: pointer;
  transition:
    color var(--motion-fast) var(--ease-standard),
    border-color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard);
}

.lang-option:hover {
  color: var(--color-text-primary);
  background: var(--color-surface-hover);
}

.lang-option.active {
  color: var(--color-brand);
  border-color: var(--color-brand);
  background: var(--color-brand-soft);
}

.drawer-auth {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.drawer-user {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2);
  border-radius: var(--radius-control);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  text-decoration: none;
}

/* ---------- Transitions ---------- */
.drawer-fade-enter-active,
.drawer-fade-leave-active {
  transition: opacity var(--motion-base) var(--ease-standard);
}

.drawer-fade-enter-from,
.drawer-fade-leave-to {
  opacity: 0;
}

.drawer-slide-enter-active,
.drawer-slide-leave-active {
  transition: transform var(--motion-base) var(--ease-exit);
}

.drawer-slide-enter-from,
.drawer-slide-leave-to {
  transform: translateX(100%);
}

/* ---------- Responsive ---------- */
@media (max-width: 1024px) {
  .header-search {
    display: none;
  }
}

@media (max-width: 768px) {
  .header-inner {
    padding: 0 var(--space-3);
    gap: var(--space-2);
  }

  .logo-text {
    display: none;
  }

  .nav {
    display: none;
  }

  .icon-btn:not(.mobile-menu-btn) {
    display: none;
  }

  .lang-dropdown,
  .user-dropdown,
  .header-actions > .app-btn {
    display: none;
  }

  .mobile-menu-btn {
    display: inline-flex;
  }
}
</style>
