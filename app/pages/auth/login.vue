<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AuthPanel from '@/components/auth/AuthPanel.vue'
import LoginForm from '@/components/auth/LoginForm.vue'

definePageMeta({ layout: 'auth', title: 'Login' })

const { t } = useI18n()
const localePath = useLocalePath()

const route = useRoute()
const router = useRouter()

/** 还原 query.redirect（仅接受站内相对路径，防开放重定向） */
const redirect = computed(() => {
  const raw = route.query.redirect
  if (typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//')) return raw
  return localePath('/')
})

function onSuccess() {
  void router.push(redirect.value)
}

function goRegister() {
  void router.push(localePath('/auth/register'))
}
</script>

<template>
  <AuthPanel :title="t('auth.login')" :description="t('auth.loginDesc')">
    <LoginForm :redirect="redirect" @success="onSuccess" @switch="goRegister" />
  </AuthPanel>
</template>

<style scoped>
.auth-panel :deep(.auth-panel-body) {
  gap: var(--space-5);
}
</style>
