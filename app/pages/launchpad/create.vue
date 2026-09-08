<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  getIssuancePolicy, uploadTokenMetadata, chargeServiceFee,
  createIssuanceChallenge, createTokenIssuance,
  getTokenIssuance, getPendingTransaction, submitSignedTransaction,
} from '@/api/launchpad'
import type { IssuancePolicy, TokenIssuance, PendingTransaction } from '@/types/launchpad'
import type { PaymentProfile } from '@/types/launchpad'
import { useSolanaWallet } from '@/composables/useSolanaWallet'
import { useToastStore } from '@/stores/toast'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppPanel from '@/components/ui/AppPanel.vue'
import { ArrowLeft, Check, Loader2 } from '@lucide/vue'

definePageMeta({ title: 'Create Token' })

const { t } = useI18n()
const localePath = useLocalePath()
const toast = useToastStore()
const wallet = useSolanaWallet()

/* ---------- Policy ---------- */
const policy = ref<IssuancePolicy | null>(null)
const policyLoading = ref(true)

async function loadPolicy() {
  policyLoading.value = true
  try {
    policy.value = await getIssuancePolicy()
  } catch {
    toast.push(t('common.loadFailed'), 'error')
  } finally {
    policyLoading.value = false
  }
}

/* ---------- 表单 ---------- */
const name = ref('')
const symbol = ref('')
const description = ref('')
const logoFile = ref<File | null>(null)
const initialBuySol = ref('')        // lamports 之外的 SOL 展示值
const feeCurrency = ref('sol')
const paymentProfile = ref<PaymentProfile | null>(null)
const idempotencyKey = `launch-${crypto.randomUUID?.() ?? String(Date.now())}`

const MODE_INFO: Record<PaymentProfile, { titleKey: string; descKey: string }> = {
  sponsored_platform: { titleKey: 'launchpad.modeA', descKey: 'launchpad.modeADesc' },
  service_fee_platform: { titleKey: 'launchpad.modeB', descKey: 'launchpad.modeBDesc' },
  service_fee_plus_external_initial_buy: { titleKey: 'launchpad.modeC', descKey: 'launchpad.modeCDesc' },
  external_wallet: { titleKey: 'launchpad.modeD', descKey: 'launchpad.modeDDesc' },
}

const availableProfiles = computed<PaymentProfile[]>(() => {
  if (!policy.value) return []
  const all = policy.value.payment_profiles
  // 模式 B/C 依赖服务费策略开放
  if (!policy.value.service_fee_required && !policy.value.service_fee_currencies.length) {
    return all.filter((m) => m !== 'service_fee_platform' && m !== 'service_fee_plus_external_initial_buy')
  }
  return all
})

const needsServiceFee = computed(() =>
  paymentProfile.value === 'service_fee_platform' || paymentProfile.value === 'service_fee_plus_external_initial_buy',
)
const needsInitialBuy = computed(() =>
  paymentProfile.value === 'service_fee_plus_external_initial_buy' || paymentProfile.value === 'external_wallet',
)
const initialBuyLamports = computed(() => {
  const v = Number(initialBuySol.value)
  return needsInitialBuy.value && Number.isFinite(v) && v > 0 ? Math.round(v * 1e9) : 0
})

/** 四种付款模式 → 契约请求字段（doc:448-453 模式表） */
const paymentFields = computed(() => {
  switch (paymentProfile.value) {
    case 'service_fee_platform':
      return { fee_mode: 'service_fee', chain_fee_payer: 'platform' }
    case 'service_fee_plus_external_initial_buy':
      return { fee_mode: 'service_fee', chain_fee_payer: 'platform' }
    case 'external_wallet':
      return { fee_mode: 'sponsored', chain_fee_payer: 'issuer' }
    case 'sponsored_platform':
    default:
      return { fee_mode: 'sponsored', chain_fee_payer: 'platform' }
  }
})

const formError = ref('')
function validateForm(): boolean {
  if (!wallet.address.value) { formError.value = t('launchpad.err.connectFirst'); return false }
  if (!name.value.trim() || name.value.trim().length > 32) { formError.value = t('launchpad.err.name'); return false }
  const sym = symbol.value.trim().toUpperCase()
  if (!sym || sym.length > 10) { formError.value = t('launchpad.err.symbol'); return false }
  if (needsServiceFee.value && !feeCurrency.value) { formError.value = t('launchpad.err.feeCurrency'); return false }
  if (paymentProfile.value === 'service_fee_plus_external_initial_buy' && initialBuyLamports.value <= 0) {
    formError.value = t('launchpad.err.initialBuy'); return false
  }
  formError.value = ''
  return true
}

/* ---------- Metadata 上传 ---------- */
const metadataUploading = ref(false)
const metadata = ref<{ uri: string; sha256: string } | null>(null)
async function uploadMetadata() {
  if (!logoFile.value) return
  metadataUploading.value = true
  try {
    const fd = new FormData()
    fd.append('name', name.value.trim())
    fd.append('symbol', symbol.value.trim().toUpperCase())
    if (description.value.trim()) fd.append('description', description.value.trim())
    fd.append('logo', logoFile.value)
    const res = await uploadTokenMetadata(fd)
    metadata.value = { uri: res.metadata_uri, sha256: res.metadata_sha256 }
  } catch {
    toast.push(t('common.loadFailed'), 'error')
  } finally {
    metadataUploading.value = false
  }
}

/* ---------- 状态机 ---------- */
type Phase =
  | 'form' | 'charging' | 'signingChallenge' | 'submitting' | 'pollingWorker'
  | 'awaitingTx' | 'signingTx' | 'submittingTx' | 'pollingChain'
  | 'verified' | 'failed'
const phase = ref<Phase>('form')
const issuance = ref<TokenIssuance | null>(null)
const pendingTx = ref<PendingTransaction | null>(null)
const stateFlow = ref<string[]>([])
const failReason = ref('')
const feePayment = ref<{ payment_id: string } | null>(null)
const currentIssuanceId = ref<string | null>(null)
let pollTimer: ReturnType<typeof setTimeout> | null = null

function stopPoll() { if (pollTimer) { clearTimeout(pollTimer); pollTimer = null } }

const STEP_LABELS: Record<string, string> = {
  prepared: 'launchpad.stPrepared', mint_submitting: 'launchpad.stMinting', mint_created: 'launchpad.stMinted',
  metadata_submitting: 'launchpad.stMetaUp', metadata_created: 'launchpad.stMetaDone',
  atas_submitting: 'launchpad.stAta', atas_prepared: 'launchpad.stAtaDone',
  curve_submitting: 'launchpad.stCurve', curve_launched: 'launchpad.stCurveDone',
  finalized: 'launchpad.stFinal', verified: 'launchpad.stVerified',
  awaiting_user_signature: 'launchpad.stAwaitSign', manual_review: 'launchpad.stManual',
  rejected: 'launchpad.stRejected', retryable_error: 'launchpad.stRetry',
}

async function pollIssuance(id: string) {
  stopPoll()
  pollTimer = setTimeout(async function poll() {
    try {
      const it = await getTokenIssuance(id)
      issuance.value = it
      if (it.state && it.state !== issuanceLast) {
        issuanceLast = it.state
        if (STEP_LABELS[it.state] && !stateFlow.value.includes(it.state)) stateFlow.value.push(it.state)
      }
      if (it.state === 'awaiting_user_signature') {
        phase.value = 'awaitingTx'
        await signIssuanceTx(id)
        return
      }
      if (it.state === 'verified') { phase.value = 'verified'; toast.push(t('launchpad.createSuccess'), 'success'); return }
      if (it.state === 'rejected') { phase.value = 'failed'; failReason.value = it.state; return }
      pollTimer = setTimeout(poll, 2500)
    } catch {
      pollTimer = setTimeout(poll, 4000)
    }
  }, 1200)
}
let issuanceLast = ''

async function signIssuanceTx(id: string) {
  try {
    const tx = await getPendingTransaction(id)
    // 契约：签名已提交过时返回 submitted 且无交易——停止签名流程，继续轮询详情
    if (tx.user_signature_status === 'submitted') {
      phase.value = 'pollingChain'
      pollIssuance(id)
      return
    }
    if (!tx.transaction) {
      phase.value = 'awaitingTx'
      return
    }
    // 契约：当前钱包必须等于 issuer_wallet
    if (tx.issuer_wallet && wallet.address.value && tx.issuer_wallet !== wallet.address.value) {
      phase.value = 'failed'
      failReason.value = t('launchpad.err.walletMismatch')
      return
    }
    pendingTx.value = tx
    phase.value = 'signingTx'
    const signed = await wallet.signLegacyTransactionBase64(tx.transaction)
    phase.value = 'submittingTx'
    await submitSignedTransaction(id, {
      step_name: tx.step_name,
      idempotency_key: tx.idempotency_key,
      parameter_digest: tx.parameter_digest,
      prepared_transaction_message_sha256: tx.prepared_transaction_message_sha256,
      signed_transaction: signed,
    })
    phase.value = 'pollingChain'
    pollIssuance(id)
  } catch (err) {
    // 契约：resign_required / blockhash_expired 时服务端已保存新快照，重新拉取并重签
    const codes = (err as { codes?: readonly string[] })?.codes ?? []
    if (codes.includes('token_issuance.user_signature.resign_required') || codes.includes('blockhash_expired')) {
      phase.value = 'awaitingTx'
      await signIssuanceTx(id)
      return
    }
    // 钱包取消等本地错误：待签快照仍在，用户可重试
    phase.value = 'awaitingTx'
    failReason.value = t('launchpad.err.signRetryHint')
  }
}

/* ---------- 提交主流程 ---------- */
const submitting = ref(false)
async function submitAll() {
  if (!validateForm()) return
  submitting.value = true
  try {
    await wallet.connect()
    const issuerWallet = wallet.address.value!
    const sym = symbol.value.trim().toUpperCase()

    // 可选 Metadata：填写 logo 即视为上传（上传后冻结表单保证 name/symbol 一致性）
    if (logoFile.value && !metadata.value) await uploadMetadata()

    // 模式 B/C：先扣服务费
    if (needsServiceFee.value && !feePayment.value) {
      phase.value = 'charging'
      feePayment.value = await chargeServiceFee(feeCurrency.value || 'sol', idempotencyKey + ':fee')
    }

    // challenge
    phase.value = 'signingChallenge'
    const challengePayload: Record<string, unknown> = {
      network: 'devnet',
      ...paymentFields.value,
      token_id: sym.toLowerCase(),
      name: name.value.trim(),
      symbol: sym,
      decimals: 9,
      precision: 9,
      raw_supply: '1000000000000000000',
      issuer_wallet: issuerWallet,
      launch_profile: 'curve',
      initial_buy_quote_raw: initialBuyLamports.value,
    }
    if (metadata.value) {
      challengePayload.metadata_uri = metadata.value.uri
      challengePayload.metadata_expected_sha256 = metadata.value.sha256
    }
    if (needsServiceFee.value) {
      challengePayload.service_fee_currency = feeCurrency.value || 'sol'
      challengePayload.service_fee_payment_id = feePayment.value?.payment_id
    }
    const challenge = await createIssuanceChallenge(challengePayload)

    // 防盲签：challenge 过期则直接回表单重领，签名钱包必须仍是领 challenge 时的 issuer
    if (challenge.expires_at && Number.isFinite(Date.parse(challenge.expires_at)) && Date.parse(challenge.expires_at) <= Date.now()) {
      formError.value = t('launchpad.err.challengeExpired')
      phase.value = 'form'
      return
    }
    if (!wallet.address.value || wallet.address.value !== issuerWallet) {
      formError.value = t('launchpad.err.walletMismatch')
      phase.value = 'form'
      return
    }

    // 钱包对 challenge 原文签名
    const signature = await wallet.signMessage(challenge.challenge)

    // 提交发行申请
    phase.value = 'submitting'
    const payload: Record<string, unknown> = {
      ...challengePayload,
      idempotency_key: idempotencyKey,
      issuer_wallet_user_id: challenge.user_id,
      issuer_wallet_challenge: challenge.challenge,
      issuer_wallet_signature: signature,
      issuer_wallet_challenge_expires_at: challenge.expires_at,
    }
    const it = await createTokenIssuance(payload)
    issuance.value = it
    currentIssuanceId.value = String(it.id)
    issuanceLast = ''
    phase.value = 'pollingWorker'
    pollIssuance(String(it.id))
  } catch (err) {
    const codes = (err as { codes?: readonly string[] })?.codes ?? []
    formError.value = codes[0] || t('common.loadFailed')
    phase.value = 'form'
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  wallet.detect()
  void loadPolicy()
})
onBeforeUnmount(stopPoll)

</script>

<template>
  <div class="create-page">
    <div class="page-head">
      <NuxtLink :to="localePath('/launchpad')" class="back">
        <ArrowLeft :size="14" /> {{ t('launchpad.backToMarkets') }}
      </NuxtLink>
      <h1 class="title">{{ t('launchpad.createToken') }}</h1>
      <p class="desc">{{ t('launchpad.createDesc') }}</p>
    </div>

    <!-- 钱包前置 -->
    <AppPanel class="block" :title="t('launchpad.stepWallet')">
      <template v-if="!wallet.walletAvailable">
        <p class="hint">{{ t('launchpad.needWallet') }}</p>
      </template>
      <template v-else-if="!wallet.connected.value">
        <AppButton variant="primary" size="sm" :loading="wallet.connecting.value" @click="wallet.connect()">
          {{ t('launchpad.connectWallet') }}
        </AppButton>
      </template>
      <div v-else class="wallet-ok">
        <Check :size="16" />
        <span class="mono">{{ wallet.address.value }}</span>
      </div>
    </AppPanel>

    <!-- 代币信息 -->
    <AppPanel class="block" :title="t('launchpad.stepInfo')">
      <div class="form-grid">
        <!-- Metadata 上传后冻结：契约要求 challenge 的 name/symbol 与 Metadata 完全一致 -->
        <AppInput v-model="name" :label="t('launchpad.fName')" :placeholder="t('launchpad.pName')" maxlength="32" :disabled="!!metadata" />
        <AppInput v-model="symbol" :label="t('launchpad.fSymbol')" :placeholder="t('launchpad.pSymbol')" maxlength="10" :disabled="!!metadata" />
      </div>
      <AppInput v-model="description" :label="t('launchpad.fDesc') + '（' + t('common.optional') + '）'" maxlength="1000" class="mt" />
      <div class="upload-row mt">
        <span class="lbl">{{ t('launchpad.fLogo') }}（{{ t('common.optional') }}）</span>
        <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" @change="(e: Event) => logoFile = (e.target as HTMLInputElement).files?.[0] ?? null" />
      </div>
      <p class="hint">{{ t('launchpad.supplyNote') }}</p>
    </AppPanel>

    <!-- 付款模式 -->
    <AppPanel class="block" :title="t('launchpad.stepPayment')">
      <div v-if="policyLoading" class="hint">{{ t('common.loading') }}</div>
      <template v-else-if="policy">
        <div class="mode-grid">
          <button
            v-for="p in availableProfiles"
            :key="p"
            type="button"
            class="mode-card"
            :class="{ active: paymentProfile === p }"
            @click="paymentProfile = p"
          >
            <span class="mode-title">{{ t(MODE_INFO[p].titleKey) }}</span>
            <span class="mode-desc">{{ t(MODE_INFO[p].descKey) }}</span>
          </button>
        </div>

        <div v-if="needsServiceFee" class="fee-row mt">
          <span class="lbl">{{ t('launchpad.feeCurrency') }}</span>
          <button
            v-for="c in policy.service_fee_currencies"
            :key="c"
            type="button"
            class="sl-btn"
            :class="{ active: feeCurrency === c }"
            @click="feeCurrency = c"
          >
            {{ c.toUpperCase() }} · {{ policy.service_fee_options[c] }}
          </button>
        </div>

        <div v-if="needsInitialBuy" class="mt">
          <AppInput v-model="initialBuySol" :label="t('launchpad.initialBuy')" type="number" numeric placeholder="0.05" />
          <p class="hint">{{ t('launchpad.initialBuyHint') }}</p>
        </div>

        <div v-if="paymentProfile" class="quota-line">
          {{ t('launchpad.quotaNote', { used: policy.platform_subsidy_used, limit: policy.platform_subsidy_limit }) }}
        </div>
      </template>
    </AppPanel>

    <!-- 提交 -->
    <AppPanel class="block" :title="t('launchpad.stepSubmit')">
      <template v-if="phase === 'form'">
        <AppButton variant="primary" size="md" :loading="submitting" @click="submitAll">
          {{ t('launchpad.signAndSubmit') }}
        </AppButton>
        <p v-if="formError" class="warn">{{ formError }}</p>
      </template>

      <template v-else>
        <div class="lc">
          <div class="lc-step" :class="{ done: phase !== 'charging', active: phase === 'charging' }">
            {{ t('launchpad.lcCharge') }}
          </div>
          <div class="lc-step" :class="{ done: ['submitting', 'pollingWorker', 'awaitingTx', 'signingTx', 'submittingTx', 'pollingChain', 'verified'].includes(phase), active: phase === 'signingChallenge' }">
            {{ t('launchpad.lcChallengeSign') }}
          </div>
          <div class="lc-step" :class="{ done: ['pollingWorker', 'awaitingTx', 'signingTx', 'submittingTx', 'pollingChain', 'verified'].includes(phase), active: phase === 'submitting' }">
            {{ t('launchpad.lcSubmitIssuance') }}
          </div>
          <div class="lc-step" :class="{ done: phase === 'verified', active: ['pollingWorker', 'awaitingTx', 'signingTx', 'submittingTx', 'pollingChain'].includes(phase) }">
            {{ t('launchpad.lcOnchain') }}
          </div>
        </div>

        <div v-if="phase === 'signingChallenge'" class="signing-hint">
          <Loader2 :size="14" class="spin" /> {{ t('launchpad.signInWallet') }}
        </div>
        <div v-if="phase === 'awaitingTx' || phase === 'signingTx'" class="signing-hint warn">
          <Loader2 :size="14" class="spin" /> {{ t('launchpad.txSignInWallet') }}
        </div>
        <div v-if="phase === 'awaitingTx' && currentIssuanceId" class="retry-row">
          <AppButton variant="secondary" size="sm" @click="signIssuanceTx(currentIssuanceId)">
            {{ t('launchpad.retrySign') }}
          </AppButton>
          <span v-if="failReason" class="hint">{{ failReason }}</span>
        </div>

        <!-- 状态机流水 -->
        <div v-if="stateFlow.length" class="flow">
          <span v-for="st in stateFlow" :key="st" class="flow-step">{{ t(STEP_LABELS[st] || st) }}</span>
        </div>

        <div v-if="phase === 'verified'" class="done-box">
          <Check :size="18" />
          <span>{{ t('launchpad.createSuccess') }}</span>
          <AppButton variant="secondary" size="sm" @click="navigateTo(localePath('/launchpad'))">
            {{ t('launchpad.backToMarkets') }}
          </AppButton>
        </div>
        <p v-if="phase === 'failed'" class="warn">{{ t('launchpad.err.createFailed') }}: {{ failReason }}</p>
      </template>
    </AppPanel>
  </div>
</template>

<style scoped>
.create-page{ max-width:860px; margin:0 auto; padding:32px 24px 64px; }
.page-head{ margin-bottom:24px; }
.back{ display:inline-flex; align-items:center; gap:6px; color:var(--color-text-secondary); font-size:13px; text-decoration:none; margin-bottom:16px; }
.back:hover{ color:var(--color-text-primary); }
.title{ font-family:var(--font-display); font-style:italic; font-size:34px; font-weight:800; letter-spacing:-0.02em; margin:0 0 8px; color:#FFF; }
.desc{ color:var(--color-text-secondary); margin:0; }

.block{ margin-bottom:20px; }
.block :deep(.panel-head){ padding:14px 20px; }
.block :deep(.panel-body){ padding:20px; }
.hint{ margin:8px 0 0; font-size:12px; color:var(--color-text-muted); line-height:1.6; }
.mt{ margin-top:14px; }
.lbl{ font-size:12px; color:var(--color-text-muted); }
.form-grid{ display:grid; grid-template-columns:1fr 1fr; gap:14px; }
.upload-row{ display:flex; align-items:center; gap:12px; }
.upload-row input{ font-size:12px; color:var(--color-text-secondary); }
.supply-note{ margin:12px 0 0; }
.wallet-ok{ display:flex; align-items:center; gap:8px; color:var(--color-positive); font-size:13px; }

.mode-grid{ display:grid; grid-template-columns:1fr 1fr; gap:12px; }
.mode-card{
  appearance:none; text-align:left; border:1px solid var(--color-border); background:var(--color-surface-input);
  border-radius:14px; padding:16px; cursor:pointer; display:flex; flex-direction:column; gap:6px;
  transition:border-color var(--motion-fast) var(--ease-standard), background-color var(--motion-fast) var(--ease-standard);
}
.mode-card:hover{ border-color:var(--color-border-strong); }
.mode-card.active{ border-color:var(--color-brand); background:rgba(23,212,162,0.06); }
.mode-title{ font-weight:700; font-size:14px; color:#FFF; }
.mode-desc{ font-size:12px; line-height:1.6; color:var(--color-text-secondary); }

.fee-row{ display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.sl-btn{
  appearance:none; border:1px solid var(--color-border); background:transparent; color:var(--color-text-secondary);
  font-size:12px; padding:6px 12px; border-radius:8px; cursor:pointer;
}
.sl-btn.active{ border-color:var(--color-brand); color:var(--color-brand); }
.quota-line{ margin:12px 0 0; font-size:11px; color:var(--color-text-muted); }

.warn{ margin:12px 0 0; font-size:12px; color:var(--color-negative); word-break:break-all; }
.signing-hint{ display:flex; align-items:center; gap:8px; font-size:13px; color:var(--color-text-secondary); }
.signing-hint.warn{ color:#E8B64C; }
.spin{ animation:spin 1s linear infinite; }
@keyframes spin{ to{ transform:rotate(360deg); } }

.lc{ display:flex; flex-direction:column; gap:8px; margin-bottom:16px; }
.lc-step{
  font-size:12px; color:var(--color-text-muted); padding:9px 12px; border-radius:8px;
  border:1px solid var(--color-border); display:flex; justify-content:space-between;
}
.lc-step.done{ color:var(--color-positive); border-color:rgba(23,212,162,0.3); }
.lc-step.active{ color:#FFF; border-color:var(--color-brand); }
.flow{ display:flex; flex-wrap:wrap; gap:6px; margin:0 0 16px; }
.flow-step{ font-size:10px; padding:3px 8px; border-radius:6px; background:var(--color-surface-input); color:var(--color-text-secondary); font-family:var(--font-mono); }
.done-box{ display:flex; align-items:center; gap:10px; color:var(--color-positive); font-size:14px; }

@media(max-width:640px){ .form-grid,.mode-grid{ grid-template-columns:1fr; } }
</style>
