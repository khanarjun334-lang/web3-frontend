import { defineStore } from 'pinia'
import { MAX_TOASTS, TOAST_DURATION_MS } from '@/utils/constants'

export type ToastType = 'success' | 'error' | 'warning' | 'info'

export interface ToastItem {
  id: number
  message: string
  type: ToastType
}

let toastId = 0

export const useToastStore = defineStore('toast', {
  state: () => ({
    items: [] as ToastItem[],
  }),
  actions: {
    push(message: string, type: ToastType = 'info') {
      const id = ++toastId
      if (this.items.length >= MAX_TOASTS) {
        this.items = this.items.slice(-(MAX_TOASTS - 1))
      }
      this.items.push({ id, message, type })
      setTimeout(() => this.remove(id), TOAST_DURATION_MS)
    },
    remove(id: number) {
      this.items = this.items.filter((t) => t.id !== id)
    },
  },
})
