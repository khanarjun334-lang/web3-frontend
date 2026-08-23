<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { useAuthStore } from '@/stores/auth'
import { saveLocale } from '@/composables/useGeoLocale'
import { useNotImplemented } from '@/composables/useNotImplemented'

const route = useRoute()
const auth = useAuthStore()
const { locale, t } = useI18n()
const switchLocalePath = useSwitchLocalePath()
const localePath = useLocalePath()

const langOpen = ref(false)

const navItems = computed(() => [
  { label: t('header.markets'), path: '/markets' },
  { label: t('header.trade'), path: `/trade/spot/${DEFAULT_SYMBOL}` },
  { label: t('header.derivatives'), path: `/trade/futures/${DEFAULT_SYMBOL}` },
  { label: t('header.tools'), path: '/orders' },
])

function isActive(path: string): boolean {
  if (path === '/markets') return route.path === '/markets' || route.path.endsWith('/markets')
  if (path.startsWith('/trade/spot')) return route.path.includes('/trade/spot')
  if (path.startsWith('/trade/futures')) return route.path.includes('/trade/futures')
  return route.path.endsWith(path)
}

const userName = computed(() => auth.user?.nickname ?? auth.user?.username ?? '')

const notImplemented = useNotImplemented()

const LOCALES: { code: 'zh' | 'en'; name: string }[] = [
  { code: 'zh', name: '中文' },
  { code: 'en', name: 'English' },
]

const currentLocale = computed(() => (locale.value === 'en' ? 'EN' : '中'))

async function pickLocale(code: 'zh' | 'en') {
  if (code === locale.value) {
    langOpen.value = false
    return
  }
  saveLocale(code)
  langOpen.value = false
  const path = switchLocalePath(code)
  if (path) await navigateTo(path)
}
</script>

<template>
  <header class="app-header">
    <div class="header-inner">
      <div class="header-left">
        <router-link :to="localePath('/')" class="logo">
          <span class="logo-icon">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
            </svg>
          </span>
          <span class="logo-text">Stellar Exchange</span>
        </router-link>

        <nav class="nav">
          <router-link
            v-for="item in navItems"
            :key="item.path"
            :to="localePath(item.path)"
            class="nav-item"
            :class="{ active: isActive(item.path) }"
          >
            {{ item.label }}
          </router-link>
        </nav>
      </div>

      <div class="header-actions">
        <div class="search-box">
          <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <input type="text" :placeholder="t('header.searchPlaceholder')" readonly @click="notImplemented" />
        </div>

        <button type="button" class="icon-btn" :aria-label="t('header.notifications')" @click="notImplemented">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
        </button>

        <button type="button" class="icon-btn" :aria-label="t('header.settings')" @click="notImplemented">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>

        <div class="lang-switcher" @mouseleave="langOpen = false">
          <button
            type="button"
            class="lang-btn"
            :aria-label="t('header.language')"
            @click="langOpen = !langOpen"
          >
            <svg class="lang-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10" />
              <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
            <span>{{ currentLocale }}</span>
            <svg class="lang-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          <div v-if="langOpen" class="lang-menu">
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

        <template v-if="auth.isAuthenticated">
          <router-link class="user-chip" :to="localePath('/profile')">
            <span class="user-avatar">{{ (userName || 'U').slice(0, 1).toUpperCase() }}</span>
            <span class="user-name">{{ userName || t('header.myAccount') }}</span>
          </router-link>
        </template>

        <template v-else>
          <router-link class="login-btn" :to="localePath('/auth/login')">{{ t('header.login') }}</router-link>
          <router-link class="signup-btn" :to="localePath('/auth/register')">{{ t('header.signup') }}</router-link>
        </template>
      </div>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  height: var(--header-height);
  min-height: var(--header-height);
  background: var(--color-bg);
  border-bottom: 1px solid var(--color-border);
  position: sticky;
  top: 0;
  z-index: 100;
}

.header-inner {
  width: 100%;
  height: 100%;
  padding: 0 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  min-width: 0;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 32px;
  flex: 0 1 auto;
  min-width: 0;
}

.logo {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
}

.logo-icon {
  width: 28px;
  height: 28px;
  color: var(--color-accent);
  display: flex;
  align-items: center;
  justify-content: center;
}

.logo-icon svg {
  width: 100%;
  height: 100%;
}

.logo-text {
  color: var(--color-accent);
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.2px;
}

.nav {
  display: flex;
  gap: 8px;
  flex: 0 1 auto;
  min-width: 0;
}

.nav-item {
  color: var(--color-text-secondary);
  font-size: 14px;
  font-weight: 500;
  padding: 8px 14px;
  border-radius: var(--radius-md);
  text-decoration: none;
  transition: color 0.15s, background 0.15s;
  position: relative;
}

.nav-item:hover {
  color: var(--color-text);
  background: var(--color-bg-hover);
}

.nav-item.active {
  color: var(--color-text);
  background: var(--color-bg-hover);
}

.nav-item.active::after {
  content: '';
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 2px;
  height: 2px;
  background: var(--color-accent);
  border-radius: 1px;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 0 0 auto;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--color-bg-panel);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: 0 12px;
  height: 36px;
  min-width: 180px;
  transition: border-color 0.15s;
}

.search-box:focus-within {
  border-color: var(--color-border-strong);
}

.search-icon {
  width: 16px;
  height: 16px;
  color: var(--color-text-tertiary);
  flex: 0 0 auto;
}

.search-box input {
  flex: 1;
  border: none;
  outline: none;
  background: transparent;
  color: var(--color-text);
  font-size: 13px;
  min-width: 0;
}

.search-box input::placeholder {
  color: var(--color-text-tertiary);
}

.icon-btn {
  width: 36px;
  height: 36px;
  border-radius: var(--radius-md);
  border: none;
  background: transparent;
  color: var(--color-text-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: color 0.15s, background 0.15s;
}

.icon-btn:hover {
  color: var(--color-text);
  background: var(--color-bg-hover);
}

.icon-btn svg {
  width: 18px;
  height: 18px;
}

.lang-switcher {
  position: relative;
  flex: 0 0 auto;
}

.lang-btn {
  height: 34px;
  padding: 0 10px;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border-strong);
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 12px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: all 0.15s;
}

.lang-btn:hover {
  color: var(--color-text);
  border-color: var(--color-accent);
}

.lang-icon {
  width: 15px;
  height: 15px;
}

.lang-caret {
  width: 12px;
  height: 12px;
}

.lang-menu {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  min-width: 120px;
  padding: 4px;
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
  z-index: 110;
  display: flex;
  flex-direction: column;
}

.lang-option {
  border: none;
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 13px;
  text-align: left;
  padding: 8px 12px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: all 0.15s;
}

.lang-option:hover {
  color: var(--color-text);
  background: var(--color-bg-hover);
}

.lang-option.active {
  color: var(--color-accent);
  font-weight: 600;
}

.login-btn,
.signup-btn {
  height: 34px;
  padding: 0 18px;
  border-radius: var(--radius-md);
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
}

.login-btn {
  border: 1px solid var(--color-border-strong);
  background: transparent;
  color: var(--color-text);
}

.login-btn:hover {
  border-color: var(--color-accent);
  color: var(--color-accent);
}

.signup-btn {
  border: none;
  background: var(--color-accent);
  color: #000;
}

.signup-btn:hover {
  background: var(--color-accent-hover);
}

.user-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 10px 4px 4px;
  border-radius: var(--radius-lg);
  background: var(--color-bg-panel);
  border: 1px solid var(--color-border);
  text-decoration: none;
  transition: border-color 0.15s;
}

.user-chip:hover {
  border-color: var(--color-border-strong);
}

.user-avatar {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--color-accent-soft);
  color: var(--color-accent);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
}

.user-name {
  color: var(--color-text);
  font-size: 13px;
  font-weight: 500;
}

@media (max-width: 1280px) {
  .header-inner {
    padding: 0 16px;
    gap: 16px;
  }

  .header-left {
    gap: 20px;
  }

  .nav-item {
    padding: 8px 12px;
  }

  .search-box {
    min-width: 140px;
  }
}

@media (max-width: 1024px) {
  .search-box {
    display: none;
  }
}

@media (max-width: 768px) {
  .header-inner {
    padding: 0 16px;
    gap: 16px;
  }

  .logo-text {
    display: none;
  }

  .nav {
    gap: 4px;
  }

  .nav-item {
    padding: 8px 10px;
    font-size: 13px;
  }

  .icon-btn {
    display: none;
  }
}
</style>
