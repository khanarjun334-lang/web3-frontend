<script setup lang="ts">
import { APP_NAME } from '@/utils/constants'
import { useNotImplemented } from '@/composables/useNotImplemented'
import LogoMark from './LogoMark.vue'

const { t } = useI18n()
const localePath = useLocalePath()
const notImplemented = useNotImplemented()
</script>

<template>
  <footer class="app-footer">
    <div class="footer-inner">
      <div class="footer-col brand">
        <div class="footer-logo">
          <LogoMark :size="24" class="logo-icon" />
          <span class="logo-text">{{ APP_NAME }}</span>
        </div>
        <p class="footer-desc">
          © {{ new Date().getFullYear() }} {{ APP_NAME }}.<br />
          {{ t('footer.tagline') }}
        </p>
      </div>

      <div class="footer-col">
        <h4 class="footer-title">{{ t('footer.platform') }}</h4>
        <ul class="footer-links">
          <li><NuxtLink :to="localePath('/buy')">{{ t('header.buyNav') }}</NuxtLink></li>
          <li><NuxtLink :to="localePath('/markets')">{{ t('footer.markets') }}</NuxtLink></li>
          <li><NuxtLink :to="localePath('/trade/spot/BTCUSDT')">{{ t('header.spotNav') }}</NuxtLink></li>
          <li><NuxtLink :to="localePath('/trade/futures/BTCUSDT')">{{ t('header.futuresNav') }}</NuxtLink></li>
          <li><NuxtLink :to="localePath('/finance')">{{ t('header.financeNav') }}</NuxtLink></li>
        </ul>
      </div>

      <div class="footer-col">
        <h4 class="footer-title">{{ t('footer.support') }}</h4>
        <ul class="footer-links">
          <li><a href="#" @click.prevent="notImplemented">{{ t('footer.supportItem') }}</a></li>
          <li><a href="#" @click.prevent="notImplemented">{{ t('footer.submitRequest') }}</a></li>
          <li><a href="#" @click.prevent="notImplemented">{{ t('footer.apiDocs') }}</a></li>
        </ul>
      </div>

      <div class="footer-col">
        <h4 class="footer-title">{{ t('footer.legal') }}</h4>
        <ul class="footer-links">
          <li><a href="#" @click.prevent="notImplemented">{{ t('footer.legalItem') }}</a></li>
          <li><a href="#" @click.prevent="notImplemented">{{ t('footer.privacy') }}</a></li>
          <li><a href="#" @click.prevent="notImplemented">{{ t('footer.terms') }}</a></li>
          <li><a href="#" @click.prevent="notImplemented">{{ t('footer.risk') }}</a></li>
        </ul>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.app-footer {
  background: var(--color-bg);
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  padding: var(--space-12) var(--space-6) calc(var(--space-8) + env(safe-area-inset-bottom, 0px));
}

.footer-inner {
  width: min(100%, 1440px);
  margin: 0 auto;
  display: grid;
  grid-template-columns: 2fr repeat(3, 1fr);
  gap: var(--space-8);
}

.footer-col.brand {
  padding-right: var(--space-8);
}

.footer-logo {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: var(--space-4);
}

.logo-icon {
  color: var(--color-text-primary);
}

.logo-text {
  color: var(--color-text-primary);
  font-family: var(--font-display);
  font-size: var(--text-body);
  font-weight: 800;
  letter-spacing: -0.01em;
}

.footer-desc {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  line-height: var(--leading-normal);
  margin: 0;
}

.footer-title {
  color: var(--color-text-primary);
  font-size: var(--text-sm);
  font-weight: 600;
  margin: 0 0 var(--space-4);
}

.footer-links {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.footer-links a {
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
  text-decoration: none;
  transition: color var(--motion-fast) var(--ease-standard);
}

.footer-links a:hover {
  color: var(--color-brand);
}

@media (max-width: 768px) {
  .app-footer {
    padding: var(--space-8) var(--space-4) var(--space-6);
  }

  .footer-inner {
    grid-template-columns: 1fr 1fr;
    gap: var(--space-6) var(--space-4);
  }

  .footer-col.brand {
    grid-column: 1 / -1;
    padding-right: 0;
  }
}

@media (max-width: 480px) {
  .footer-inner {
    grid-template-columns: 1fr;
  }
}
</style>
