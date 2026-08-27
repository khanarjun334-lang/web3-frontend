import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { ApiKey, CreatedApiKey, OtpSetup, Phone, UserActivity, UserLabel } from '@/types/profile'
import type { MemberLevels } from '@/types/market'
import { apiErrorI18nKey } from '@/api/http'
import {
  bindPhone,
  createApiKey,
  deleteApiKey,
  enableOtp,
  generateOtpQrCode,
  getApiKeys,
  getUserActivity,
  getUserLabels,
  sendPhoneVerificationCode,
  verifyPhone,
} from '@/api/profile'
import { getMemberLevels } from '@/api/trading'
import { useToastStore } from './toast'

/**
 * 个人中心资源 store：API Keys、OTP、手机绑定、活动记录。
 * 用户基础信息（读取/更新资料、密码）归属 auth store。
 */
export const useProfileStore = defineStore('profile', () => {
  const { t } = useNuxtApp().$i18n
  const toast = useToastStore()

  function toastApiError(error: unknown) {
    const key = apiErrorI18nKey(error)
    toast.push(String(t(key)), 'error')
  }

  /* ---------- API Keys ---------- */
  const apiKeys = ref<ApiKey[]>([])
  const loadingApiKeys = ref(false)

  async function fetchApiKeys() {
    loadingApiKeys.value = true
    try {
      apiKeys.value = await getApiKeys()
    } finally {
      loadingApiKeys.value = false
    }
  }

  async function addApiKey(algorithm?: string): Promise<CreatedApiKey | null> {
    try {
      const created = await createApiKey(algorithm)
      apiKeys.value.push(created)
      toast.push(t('profile.apiKeyCreated'), 'success')
      return created
    } catch (error) {
      toastApiError(error)
      return null
    }
  }

  async function removeApiKey(id: string): Promise<boolean> {
    try {
      await deleteApiKey(id)
      apiKeys.value = apiKeys.value.filter((k) => k.id !== id)
      toast.push(t('profile.apiKeyDeleted'), 'info')
      return true
    } catch (error) {
      toastApiError(error)
      return false
    }
  }

  /* ---------- OTP ---------- */
  const otpSetup = ref<OtpSetup | null>(null)
  const loadingOtp = ref(false)

  async function prepareOtp(): Promise<OtpSetup | null> {
    loadingOtp.value = true
    try {
      otpSetup.value = await generateOtpQrCode()
      return otpSetup.value
    } finally {
      loadingOtp.value = false
    }
  }

  async function confirmOtp(code: string): Promise<boolean> {
    try {
      await enableOtp(code)
      otpSetup.value = null
      toast.push(t('profile.otpEnabled'), 'success')
      return true
    } catch (error) {
      toastApiError(error)
      return false
    }
  }

  /* ---------- Phone ---------- */
  const phone = ref<Phone | null>(null)

  async function sendPhoneCode(input: Phone): Promise<boolean> {
    try {
      await sendPhoneVerificationCode(input)
      phone.value = input
      toast.push(t('profile.phoneCodeSent'), 'info')
      return true
    } catch (error) {
      toastApiError(error)
      return false
    }
  }

  async function verifyPhoneCode(input: Phone, code: string): Promise<boolean> {
    try {
      await verifyPhone(input, code)
      phone.value = { ...input, validated: true }
      toast.push(t('profile.phoneBound'), 'success')
      return true
    } catch (error) {
      toastApiError(error)
      return false
    }
  }

  async function savePhone(input: Phone): Promise<boolean> {
    try {
      await bindPhone(input)
      phone.value = input
      toast.push(t('profile.phoneBound'), 'success')
      return true
    } catch (error) {
      toastApiError(error)
      return false
    }
  }

  /* ---------- Activity ---------- */
  const activities = ref<UserActivity[]>([])
  const loadingActivities = ref(false)

  async function fetchActivities(topic: 'all' | 'session' | 'password' | 'otp' = 'all') {
    loadingActivities.value = true
    try {
      activities.value = await getUserActivity(topic)
    } finally {
      loadingActivities.value = false
    }
  }

  /* ---------- Labels & Member Levels ---------- */
  const labels = ref<UserLabel[]>([])
  const loadingLabels = ref(false)

  async function fetchLabels() {
    loadingLabels.value = true
    try {
      labels.value = await getUserLabels()
    } finally {
      loadingLabels.value = false
    }
  }

  const memberLevels = ref<MemberLevels | null>(null)
  const loadingMemberLevels = ref(false)

  async function fetchMemberLevels() {
    loadingMemberLevels.value = true
    try {
      memberLevels.value = await getMemberLevels()
    } finally {
      loadingMemberLevels.value = false
    }
  }

  return {
    apiKeys,
    loadingApiKeys,
    fetchApiKeys,
    addApiKey,
    removeApiKey,
    otpSetup,
    loadingOtp,
    prepareOtp,
    confirmOtp,
    phone,
    sendPhoneCode,
    verifyPhoneCode,
    savePhone,
    activities,
    loadingActivities,
    fetchActivities,
    labels,
    loadingLabels,
    fetchLabels,
    memberLevels,
    loadingMemberLevels,
    fetchMemberLevels,
  }
})
