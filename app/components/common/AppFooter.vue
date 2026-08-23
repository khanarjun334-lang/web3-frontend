<script setup lang="ts">
import { APP_NAME } from '@/utils/constants'
import { useNotImplemented } from '@/composables/useNotImplemented'

const { t } = useI18n()
const localePath = useLocalePath()
const notImplemented = useNotImplemented()
</script>

<template>
  <footer class="app-footer">
    <div class="footer-inner">
      <div class="footer-col brand">
        <div class="footer-logo">
          <svg class="logo-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
          </svg>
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
          <li><router-link :to="localePath('/markets')">{{ t('footer.markets') }}</router-link></li>
          <li><router-link :to="localePath('/trade/spot/BTCUSDT')">{{ t('footer.exchange') }}</router-link></li>
          <li><router-link :to="localePath('/assets')">{{ t('footer.academy') }}</router-link></li>
          <li><a href="#" @click.prevent="notImplemented">{{ t('footer.charity') }}</a></li>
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
  border-top: 1px solid var(--color-border);
  padding: 48px 24px 32px;
}

.footer-inner {
  width: min(100%, 1440px);
  margin: 0 auto;
  display: grid;
  grid-template-columns: 2fr repeat(3, 1fr);
  gap: 40px;
}

.footer-col.brand {
  padding-right: 40px;
}

.footer-logo {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
}

.logo-icon {
  width: 24px;
  height: 24px;
  color: var(--color-accent);
}

.logo-text {
  color: var(--color-accent);
  font-size: 18px;
  font-weight: 700;
}

.footer-desc {
  color: var(--color-text-tertiary);
  font-size: 13px;
  line-height: 1.7;
  margin: 0;
}

.footer-title {
  color: var(--color-text);
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 16px;
}

.footer-links {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.footer-links a {
  color: var(--color-text-secondary);
  font-size: 13px;
  text-decoration: none;
  transition: color 0.15s;
}

.footer-links a:hover {
  color: var(--color-accent);
}

@media (max-width: 768px) {
  .footer-inner {
    grid-template-columns: 1fr 1fr;
    gap: 32px 24px;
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
