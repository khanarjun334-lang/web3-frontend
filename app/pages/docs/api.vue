<script setup lang="ts">
import { computed } from 'vue'

definePageMeta({ title: 'API Docs' })

const { t } = useI18n()

const sections = computed(() => [
  { id: 'overview', label: t('docs.secOverview') },
  { id: 'public', label: t('docs.secPublic') },
  { id: 'private', label: t('docs.secPrivate') },
  { id: 'websocket', label: t('docs.secWs') },
  { id: 'errors', label: t('docs.secErrors') },
])

/** 网关模块与可用性（路径契约固定，状态以后端部署为准） */
const modules = computed(() => [
  { name: t('docs.modAuth'), path: '/api/auth', ok: true },
  { name: t('docs.modExchange'), path: '/api/exchange', ok: true },
  { name: t('docs.modStream'), path: '/ws/market', ok: true },
  { name: t('docs.modLiquidity'), path: '/api/liquidity', ok: false },
  { name: t('docs.modBusiness'), path: '/api/business', ok: false },
  { name: t('docs.modEngine'), path: '/api/engine', ok: false },
])

const conventions = computed(() => [
  t('docs.conv1'),
  t('docs.conv2'),
  t('docs.conv3'),
  t('docs.conv4'),
  t('docs.conv5'),
])

interface Endpoint {
  m: string
  p: string
  d: string
  /** 权限：public 公开 / user 需登录（缺省 user） */
  a?: 'public' | 'user'
}

const publicEndpoints = computed<Endpoint[]>(() => [
  { m: 'GET', p: '/api/exchange/public/markets', d: t('docs.epMarkets') },
  { m: 'GET', p: '/api/exchange/public/currencies', d: t('docs.epCurrencies') },
  { m: 'GET', p: '/api/exchange/public/markets/tickers', d: t('docs.epTickers') },
  { m: 'GET', p: '/api/exchange/public/markets/:market/tickers', d: t('docs.epTicker') },
  { m: 'GET', p: '/api/exchange/public/markets/:market/k-line', d: t('docs.epKline') },
  { m: 'GET', p: '/api/exchange/public/markets/:market/order-book', d: t('docs.epOrderBook') },
  { m: 'GET', p: '/api/exchange/public/markets/:market/trades', d: t('docs.epTrades') },
  { m: 'GET', p: '/api/exchange/public/member-levels', d: t('docs.epMemberLevels') },
])

const privateEndpoints = computed<Endpoint[]>(() => [
  { m: 'POST', p: '/api/auth/identity/sessions', d: t('docs.epLogin'), a: 'public' },
  { m: 'DELETE', p: '/api/auth/identity/sessions', d: t('docs.epLogout') },
  { m: 'POST', p: '/api/auth/identity/users', d: t('docs.epRegister'), a: 'public' },
  { m: 'GET', p: '/api/auth/resource/users/me', d: t('docs.epMe') },
  { m: 'GET', p: '/api/exchange/account/balances', d: t('docs.epBalances') },
  { m: 'GET', p: '/api/exchange/account/deposits', d: t('docs.epDeposits') },
  { m: 'GET', p: '/api/exchange/account/withdraws', d: t('docs.epWithdraws') },
  { m: 'GET', p: '/api/exchange/market/orders', d: t('docs.epOrders') },
  { m: 'POST', p: '/api/exchange/market/orders', d: t('docs.epCreateOrder') },
  { m: 'POST', p: '/api/exchange/market/orders/:id/cancel', d: t('docs.epCancel') },
  { m: 'GET', p: '/api/exchange/market/trades', d: t('docs.epMyTrades') },
])

const wsStreams = computed(() => [
  { name: 'global.tickers', desc: t('docs.wsTickers'), freq: t('docs.wsFreqTickers') },
  { name: '{market}.trades', desc: t('docs.wsTrades'), freq: t('docs.wsFreqTrades') },
])

const statusCodes = computed(() => [
  { c: '200', d: t('docs.st200') },
  { c: '201', d: t('docs.st201') },
  { c: '204', d: t('docs.st204') },
  { c: '400', d: t('docs.st400') },
  { c: '401', d: t('docs.st401') },
  { c: '403', d: t('docs.st403') },
  { c: '404', d: t('docs.st404') },
  { c: '422', d: t('docs.st422') },
  { c: '429', d: t('docs.st429') },
  { c: '5xx', d: t('docs.st5xx') },
])

const errorCodes = computed(() => [
  { c: 'identity.session.missing_otp', d: t('docs.ecMissingOtp'), h: t('docs.ehMissingOtp') },
  { c: 'identity.session.invalid_otp', d: t('docs.ecInvalidOtp'), h: t('docs.ehInvalidOtp') },
  { c: 'jwt.decode_and_verify', d: t('docs.ecInactive'), h: t('docs.ehInactive') },
  { c: 'market.trade.not_permitted', d: t('docs.ecNotPermitted'), h: t('docs.ehNotPermitted') },
  { c: 'record.not_found', d: t('docs.ecNotFound'), h: t('docs.ehNotFound') },
  { c: 'resource.user.no_activity', d: t('docs.ecNoActivity'), h: t('docs.ehNoActivity') },
])

function methodClass(m: string): string {
  return `m-${m.toLowerCase()}`
}

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
</script>

<template>
  <div class="api-page">
    <div class="page-head">
      <h1 class="title">{{ t('docs.apiTitle') }}</h1>
      <p class="desc">{{ t('docs.apiDescFull') }}</p>
    </div>

    <div class="api-layout">
      <aside class="api-nav" aria-label="sections">
        <button
          v-for="s in sections"
          :key="s.id"
          type="button"
          class="api-nav-item"
          @click="scrollTo(s.id)"
        >
          {{ s.label }}
        </button>
      </aside>

      <div class="api-content">
        <!-- 概览 -->
        <section id="overview" class="api-section">
          <h2>{{ t('docs.secOverview') }}</h2>
          <p class="section-desc">{{ t('docs.overviewDesc') }}</p>
          <table class="api-table">
            <thead>
              <tr>
                <th>{{ t('docs.colModule') }}</th>
                <th>{{ t('docs.colPath') }}</th>
                <th>{{ t('docs.colStatus') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="mod in modules" :key="mod.path">
                <td>{{ mod.name }}</td>
                <td class="mono path">{{ mod.path }}</td>
                <td>
                  <span class="pill" :class="mod.ok ? 'pill-ok' : 'pill-off'">
                    {{ mod.ok ? t('docs.statusAvailable') : t('docs.statusUnavailable') }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>

          <h3>{{ t('docs.convTitle') }}</h3>
          <ul class="conv-list">
            <li v-for="c in conventions" :key="c">{{ c }}</li>
          </ul>
        </section>

        <!-- 公开行情 -->
        <section id="public" class="api-section">
          <h2>{{ t('docs.secPublic') }}</h2>
          <p class="section-desc">{{ t('docs.publicDesc') }}</p>
          <table class="api-table">
            <thead>
              <tr>
                <th class="col-method">{{ t('docs.colMethod') }}</th>
                <th>{{ t('docs.colPath') }}</th>
                <th>{{ t('docs.colDesc') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="ep in publicEndpoints" :key="ep.p">
                <td class="col-method"><span class="method" :class="methodClass(ep.m)">{{ ep.m }}</span></td>
                <td class="mono path">{{ ep.p }}</td>
                <td class="desc-cell">{{ ep.d }}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <!-- 认证与账户 -->
        <section id="private" class="api-section">
          <h2>{{ t('docs.secPrivate') }}</h2>
          <p class="section-desc">{{ t('docs.privateDesc') }}</p>
          <table class="api-table">
            <thead>
              <tr>
                <th class="col-method">{{ t('docs.colMethod') }}</th>
                <th>{{ t('docs.colPath') }}</th>
                <th>{{ t('docs.colDesc') }}</th>
                <th class="col-auth">{{ t('docs.colAuth') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="ep in privateEndpoints" :key="`${ep.m} ${ep.p}`">
                <td class="col-method"><span class="method" :class="methodClass(ep.m)">{{ ep.m }}</span></td>
                <td class="mono path">{{ ep.p }}</td>
                <td class="desc-cell">{{ ep.d }}</td>
                <td class="col-auth">
                  <span class="pill" :class="ep.a === 'public' ? 'pill-ok' : 'pill-user'">
                    {{ ep.a === 'public' ? t('docs.authPublic') : t('docs.authUser') }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <!-- WebSocket -->
        <section id="websocket" class="api-section">
          <h2>{{ t('docs.secWs') }}</h2>
          <p class="section-desc">{{ t('docs.wsDesc') }}</p>
          <table class="api-table">
            <thead>
              <tr>
                <th>{{ t('docs.colStream') }}</th>
                <th>{{ t('docs.colDesc') }}</th>
                <th>{{ t('docs.colFreq') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in wsStreams" :key="s.name">
                <td class="mono path">{{ s.name }}</td>
                <td class="desc-cell">{{ s.desc }}</td>
                <td class="desc-cell">{{ s.freq }}</td>
              </tr>
            </tbody>
          </table>

          <div class="code-grid">
            <div class="code-card">
              <div class="code-card-head">{{ t('docs.wsConnect') }}</div>
              <div class="code-block">
                <p><span class="method m-wss">WSS</span> wss://{{ '{host}' }}/ws/market/public?stream=global.tickers,btcusdt.trades</p>
                <p class="muted">HTTP/1.1 101 Switching Protocols</p>
              </div>
            </div>
            <div class="code-card">
              <div class="code-card-head">{{ t('docs.wsFrames') }}</div>
              <div class="code-block">
                <p class="muted">// {{ t('docs.wsFrameSub') }}</p>
                <p>{"success":{"message":"subscribed","streams":[...]}}</p>
                <p class="muted">// {{ t('docs.wsFrameData') }}</p>
                <p>{"btcusdt.trades":{"trades":[...]}}</p>
                <p>{"global.tickers":{"btcusdt":{...}}}</p>
              </div>
            </div>
          </div>
          <p class="section-note">{{ t('docs.wsReconnectNote') }}</p>
        </section>

        <!-- 响应与错误 -->
        <section id="errors" class="api-section">
          <h2>{{ t('docs.secErrors') }}</h2>
          <p class="section-desc">{{ t('docs.errorsDesc') }}</p>

          <div class="code-grid">
            <div class="code-card">
              <div class="code-card-head">{{ t('docs.errorsShape') }}</div>
              <div class="code-block">
                <p>{</p>
                <p>&nbsp;&nbsp;"errors": ["account.withdraw.invalid_amount"]</p>
                <p>}</p>
              </div>
            </div>
            <div class="code-card">
              <div class="code-card-head">{{ t('docs.exampleQuery') }}</div>
              <div class="code-block">
                <p><span class="method m-get">GET</span> /api/exchange/account/withdraws?currency=usdt&amp;page=1&amp;limit=20</p>
              </div>
            </div>
          </div>

          <h3>{{ t('docs.statusTitle') }}</h3>
          <table class="api-table">
            <thead>
              <tr>
                <th class="col-method">{{ t('docs.colStatus') }}</th>
                <th>{{ t('docs.colDesc') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in statusCodes" :key="s.c">
                <td class="mono path status-code">{{ s.c }}</td>
                <td class="desc-cell">{{ s.d }}</td>
              </tr>
            </tbody>
          </table>

          <h3>{{ t('docs.errorCodesTitle') }}</h3>
          <table class="api-table">
            <thead>
              <tr>
                <th>{{ t('docs.colCode') }}</th>
                <th>{{ t('docs.colMeaning') }}</th>
                <th>{{ t('docs.colHandling') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="e in errorCodes" :key="e.c">
                <td class="mono path">{{ e.c }}</td>
                <td class="desc-cell">{{ e.d }}</td>
                <td class="desc-cell">{{ e.h }}</td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.api-page{ max-width:1120px; margin:0 auto; padding: var(--space-10) var(--space-6) var(--space-12); }
.page-head{ margin-bottom: var(--space-6); }
.title{ font-size: var(--text-h1); margin:0 0 var(--space-2); }
.desc{ color: var(--color-text-secondary); margin:0; max-width:640px; }

.api-layout{ display:grid; grid-template-columns: 200px 1fr; gap: var(--space-8); align-items:start; }
.api-nav{ position:sticky; top: 80px; display:flex; flex-direction:column; gap:2px; }
.api-nav-item{
  appearance:none; border:none; background:transparent; text-align:left;
  color: var(--color-text-secondary); font-size: var(--text-sm);
  padding: var(--space-2) var(--space-3); border-radius: var(--radius-control);
  cursor:pointer; transition: background-color var(--motion-fast) var(--ease-standard), color var(--motion-fast) var(--ease-standard);
}
.api-nav-item:hover{ color: var(--color-text-primary); background: var(--color-surface-hover); }

.api-section{ margin-bottom: var(--space-10); scroll-margin-top: 90px; }
.api-section h2{ font-size: var(--text-h2); margin:0 0 var(--space-2); }
.api-section h3{ font-size: var(--text-body); margin: var(--space-6) 0 var(--space-3); }
.section-desc{ color: var(--color-text-secondary); margin:0 0 var(--space-4); max-width:640px; }
.section-note{ color: var(--color-text-muted); font-size: var(--text-sm); margin: var(--space-3) 0 0; }

.api-table{ width:100%; border-collapse:collapse; font-size: var(--text-sm); }
.api-table th{
  text-align:left; font-weight:500; font-size: var(--text-label); color: var(--color-text-muted);
  padding: var(--space-2) var(--space-3); border-bottom:1px solid var(--color-border);
  white-space:nowrap;
}
.api-table td{ padding: var(--space-2) var(--space-3); border-bottom:1px solid var(--color-border); vertical-align:top; }
.api-table tbody tr:hover{ background: var(--color-surface-hover); }
.col-method, .col-auth{ width:72px; }
.path{ font-family: var(--font-mono); font-size: var(--text-caption); word-break:break-all; }
.desc-cell{ color: var(--color-text-secondary); }
.status-code{ color: var(--color-text-primary); }

.method{
  font-family: var(--font-mono); font-size: var(--text-label); font-weight:700;
  padding:1px 6px; border-radius: var(--radius-chip);
}
.m-get{ color: var(--color-positive); background: var(--color-positive-soft); }
.m-post{ color: #4a6cf7; background: rgba(74,108,247,0.12); }
.m-delete{ color: var(--color-negative); background: var(--color-negative-soft); }
.m-wss{ color: var(--color-brand); background: var(--color-brand-soft); }

.pill{
  display:inline-block; padding:1px var(--space-2); border-radius: var(--radius-chip);
  font-size: var(--text-label); white-space:nowrap;
}
.pill-ok{ color: var(--color-positive); background: var(--color-positive-soft); }
.pill-off{ color: var(--color-text-muted); background: var(--color-surface-input); }
.pill-user{ color: #4a6cf7; background: rgba(74,108,247,0.12); }

.conv-list{ margin:0; padding-left: var(--space-5); color: var(--color-text-secondary); display:flex; flex-direction:column; gap: var(--space-2); font-size: var(--text-sm); }

.code-grid{ display:grid; grid-template-columns: repeat(auto-fit,minmax(300px,1fr)); gap: var(--space-4); margin: var(--space-4) 0; }
.code-card{ border:1px solid var(--color-border); border-radius: var(--radius-field); overflow:hidden; }
.code-card-head{
  padding: var(--space-2) var(--space-3); font-size: var(--text-label); font-weight:600;
  color: var(--color-text-muted); border-bottom:1px solid var(--color-border);
  background: var(--color-surface-input); text-transform:uppercase; letter-spacing:0.06em;
}
.code-block{
  padding: var(--space-3); background: var(--color-surface-input);
  font-family: var(--font-mono); font-size: var(--text-sm);
  display:flex; flex-direction:column; gap:6px; word-break:break-all;
}
.muted{ color: var(--color-text-muted); font-size: var(--text-caption); }

@media (max-width: 800px){
  .api-layout{ grid-template-columns: 1fr; }
  .api-nav{ position:static; flex-direction:row; flex-wrap:wrap; }
}
</style>
