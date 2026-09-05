<script setup lang="ts">
import { useRouter } from 'vue-router'
import AuthPanel from '@/components/auth/AuthPanel.vue'
import RegisterForm from '@/components/auth/RegisterForm.vue'

definePageMeta({ layout: 'auth', title: 'Register' })

const { t } = useI18n()
const localePath = useLocalePath()

const router = useRouter()

function goLogin() {
  void router.push(localePath('/auth/login'))
}
</script>

<template>
  <AuthPanel :title="t('auth.register')" :description="t('auth.registerDesc')">
    <RegisterForm @go-login="goLogin" />
  </AuthPanel>
</template>
