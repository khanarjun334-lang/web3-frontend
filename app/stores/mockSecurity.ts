import { ref } from 'vue'
import { defineStore } from 'pinia'
import { createMockDevices, loadMockKyc, loadMockSecurity, saveMockKyc, saveMockSecurity, type MockDevice, type MockKycState, type MockSecurityOverview } from '@/mocks/securityMock'

export const useMockSecurityStore = defineStore('mockSecurity', () => {
  const kyc = ref<MockKycState>(loadMockKyc())
  const security = ref<MockSecurityOverview>(loadMockSecurity())
  const devices = ref<MockDevice[]>(createMockDevices())

  function persistKyc(next: MockKycState) {
    kyc.value = next
    saveMockKyc(next)
  }

  function submitStep1(info: { name: string; idNumber: string; birth: string }) {
    persistKyc({ ...kyc.value, info, step: 2, status: 'pending' })
  }

  function submitDocs(front: string, back: string) {
    persistKyc({ ...kyc.value, docFront: front, docBack: back, step: 3, status: 'pending' })
  }

  function verifyFace() {
    // 1s 后模拟审核通过
    setTimeout(() => persistKyc({ ...kyc.value, status: 'verified', step: 3 }), 1000)
  }

  function persistSecurity(next: MockSecurityOverview) {
    security.value = next
    saveMockSecurity(next)
  }

  return { kyc, security, devices, submitStep1, submitDocs, verifyFace, persistSecurity }
})
