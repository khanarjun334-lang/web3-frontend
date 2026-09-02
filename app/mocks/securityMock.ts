/**
 * P1 安全与 KYC Mock 工厂 — 纯前端，无后端依赖
 * localStorage 持久化，结构与真实接口签名一致
 */

export type KycStatus = 'unverified' | 'pending' | 'verified' | 'rejected'
export type KycStep = 1 | 2 | 3

export interface MockKycState {
  status: KycStatus
  step: KycStep
  info?: { name: string; idNumber: string; birth: string }
  docFront?: string // base64 preview
  docBack?: string
}

const KYC_KEY = 'mock:kycState'

export function createMockKycState(overrides?: Partial<MockKycState>): MockKycState {
  return { status: 'unverified', step: 1, ...overrides }
}

export function loadMockKyc(): MockKycState {
  if (typeof localStorage === 'undefined') return createMockKycState()
  try {
    const raw = localStorage.getItem(KYC_KEY)
    return raw ? (JSON.parse(raw) as MockKycState) : createMockKycState()
  } catch {
    return createMockKycState()
  }
}

export function saveMockKyc(state: MockKycState) {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(KYC_KEY, JSON.stringify(state))
}

// 设备/防钓鱼/2FA Mock
export interface MockDevice {
  id: string
  name: string
  ip: string
  location: string
  lastActive: number
}

export function createMockDevices(): MockDevice[] {
  return [
    { id: 'd1', name: 'Chrome · Windows', ip: '203.0.113.42', location: 'Singapore', lastActive: Date.now() - 1000 * 60 * 12 },
    { id: 'd2', name: 'Safari · iPhone', ip: '198.51.100.18', location: 'Hong Kong', lastActive: Date.now() - 1000 * 60 * 60 * 5 },
  ]
}

export interface MockSecurityOverview {
  twoFAEnabled: boolean
  antiPhishingCode: string | null
}

const SEC_KEY = 'mock:securityOverview'

export function loadMockSecurity(): MockSecurityOverview {
  if (typeof localStorage === 'undefined') return { twoFAEnabled: false, antiPhishingCode: null }
  try {
    const raw = localStorage.getItem(SEC_KEY)
    return raw ? (JSON.parse(raw) as MockSecurityOverview) : { twoFAEnabled: false, antiPhishingCode: null }
  } catch {
    return { twoFAEnabled: false, antiPhishingCode: null }
  }
}

export function saveMockSecurity(data: MockSecurityOverview) {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(SEC_KEY, JSON.stringify(data))
}
