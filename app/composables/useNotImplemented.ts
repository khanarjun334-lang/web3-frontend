import { useToastStore } from '@/stores/toast'

export function useNotImplemented() {
  const { t } = useI18n()
  const toast = useToastStore()

  return function notify() {
    toast.push(t('common.notImplemented'), 'info')
  }
}
