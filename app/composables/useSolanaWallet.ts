/**
 * Solana 钱包连接与签名（注入式钱包：Phantom / Solflare / OKX 等）
 *
 * 签名契约（doc/frontend-api.md）：
 * - 消息签名（challenge 原文）：对 UTF-8 字节做 Ed25519 签名，输出 base64（64 字节）
 * - 交易签名：VersionedTransaction.deserialize（保留服务端 wire 字节与签名槽位），
 *   切勿用 Legacy Transaction.from 重新编译
 */
import { ref, computed } from 'vue'
import { VersionedTransaction, Transaction } from '@solana/web3.js'

export interface SolanaInjectedProvider {
  publicKey: { toString(): string } | null
  isConnected: boolean
  connect(): Promise<{ publicKey: { toString(): string } }>
  disconnect(): Promise<void>
  signTransaction<T extends { serialize(): Uint8Array }>(tx: T): Promise<T>
  signMessage?(message: Uint8Array, encoding?: string): Promise<{ signature: Uint8Array }>
}

function getProvider(): SolanaInjectedProvider | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { solana?: SolanaInjectedProvider; solflare?: SolanaInjectedProvider }
  return w.solana ?? w.solflare ?? null
}

export function toBase64(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(bin)
}

export function utf8ToBase64(text: string): string {
  return toBase64(new TextEncoder().encode(text))
}

const walletAvailable = ref(false)
const address = ref<string | null>(null)
const connecting = ref(false)

function syncState() {
  const p = getProvider()
  walletAvailable.value = !!p
  address.value = p?.publicKey?.toString() ?? null
}

export function useSolanaWallet() {
  const connected = computed(() => address.value !== null)

  function detect() {
    syncState()
    return walletAvailable.value
  }

  async function connect(): Promise<string> {
    const p = getProvider()
    if (!p) throw new Error('SOLANA_WALLET_NOT_FOUND')
    connecting.value = true
    try {
      await p.connect()
      syncState()
      if (!address.value) throw new Error('SOLANA_WALLET_NOT_FOUND')
      return address.value
    } finally {
      connecting.value = false
    }
  }

  async function disconnect() {
    const p = getProvider()
    try { await p?.disconnect() } catch { /* 忽略断开异常 */ }
    address.value = null
  }

  /** 对 UTF-8 消息签名（challenge 原文），返回 base64 */
  async function signMessage(message: string): Promise<string> {
    if (!message) throw new Error('SOLANA_CHALLENGE_EMPTY')
    const p = getProvider()
    if (!p?.signMessage) throw new Error('SOLANA_WALLET_SIGN_MESSAGE_UNSUPPORTED')
    const res = await p.signMessage(new TextEncoder().encode(message), 'utf8')
    return toBase64(res.signature)
  }

  function decodeBase64Tx(base64Tx: string): Uint8Array {
    if (!base64Tx) throw new Error('SOLANA_TX_MALFORMED')
    let wire: Uint8Array
    try {
      wire = Uint8Array.from(atob(base64Tx), (c) => c.charCodeAt(0))
    } catch {
      throw new Error('SOLANA_TX_MALFORMED')
    }
    if (wire.length === 0) throw new Error('SOLANA_TX_MALFORMED')
    return wire
  }

  /** 对服务端构造的交易补签：base64 in → base64 out（VersionedTransaction 直反序列化） */
  async function signTransactionBase64(base64Tx: string): Promise<string> {
    const p = getProvider()
    if (!p?.signTransaction) throw new Error('SOLANA_WALLET_SIGN_TX_UNSUPPORTED')
    const wire = decodeBase64Tx(base64Tx)
    let tx: VersionedTransaction
    try {
      tx = VersionedTransaction.deserialize(wire)
    } catch {
      throw new Error('SOLANA_TX_MALFORMED')
    }
    const signed = await p.signTransaction(tx)
    return toBase64(signed.serialize())
  }

  /**
   * Legacy 交易补签（发币 issuer 自费路径契约）：Transaction.from 解析后补签，
   * 不得重新构造指令或更换 blockhash
   */
  async function signLegacyTransactionBase64(base64Tx: string): Promise<string> {
    const p = getProvider()
    if (!p?.signTransaction) throw new Error('SOLANA_WALLET_SIGN_TX_UNSUPPORTED')
    const wire = decodeBase64Tx(base64Tx)
    let tx: Transaction
    try {
      tx = Transaction.from(wire)
    } catch {
      throw new Error('SOLANA_TX_MALFORMED')
    }
    const signed = await p.signTransaction(tx)
    return toBase64(signed.serialize())
  }

  return {
    walletAvailable, address, connected, connecting,
    detect, connect, disconnect, signMessage, signTransactionBase64,
    signLegacyTransactionBase64, getProvider,
  }
}
