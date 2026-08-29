import { computed, ref, watch } from 'vue'

const FAV_STORAGE_KEY = 'demo-exchange:favorites'

function loadFavorites(): string[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(FAV_STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : []
  } catch {
    return []
  }
}

function saveFavorites(list: string[]) {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(list))
}

/** 模块级单例：跨组件共享，跨 Tab 通过 storage 事件同步 */
const favorites = ref<string[]>(loadFavorites())

// 单例持久化：浅监听即可，所有变更走整组替换，不依赖 deep:true
watch(favorites, (list) => {
  saveFavorites(list)
})

function onStorage(e: StorageEvent) {
  if (e.key === FAV_STORAGE_KEY) {
    favorites.value = loadFavorites()
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', onStorage)
  // 客户端挂载后校正一次，防止 SSR 初始空值
  if (typeof document !== 'undefined') {
    // 延迟到下一微任务，确保 localStorage 可用
    queueMicrotask(() => {
      favorites.value = loadFavorites()
    })
  }
}

export function useFavorites(symbol?: () => string) {

  const isFavorite = symbol
    ? computed(() => favorites.value.includes(symbol()))
    : computed(() => false)

  function toggleFavorite(target: string) {
    if (!target) return
    favorites.value = favorites.value.includes(target)
      ? favorites.value.filter((s) => s !== target)
      : [...favorites.value, target]
  }

  // 供全局清理（单测/HMR）
  function syncFromStorage() {
    favorites.value = loadFavorites()
  }

  return {
    favorites,
    isFavorite,
    toggleFavorite,
    syncFromStorage,
  }
}

// 单独导出的 storage 监听清理（给热更新使用）
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', () => {})
    }
  })
}
