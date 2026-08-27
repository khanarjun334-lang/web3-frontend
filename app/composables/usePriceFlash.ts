import { onScopeDispose, ref, watch, type Ref } from 'vue'

export type FlashDirection = 'up' | 'down'
export type FlashClass = '' | 'flash-up' | 'flash-down'

/**
 * 数值变化时的局部高亮反馈（Trading Data Motion 基座）。
 *
 * 规则：
 * - 首次赋值与相等值不触发；
 * - 变化时按方向输出 `flash-up` / `flash-down` class，
 *   由 CSS transition 完成 paint（只动 background-color）；
 * - 高频连续变化时高亮保持（表达数据活跃），流停止后 duration 内自动淡出；
 * - 不使用 motion-v / JS 动画实例，单元素零重建。
 *
 * 定时器池化：全站实例共享一个低频心跳做到期清理，
 * 替代「每实例一个 setTimeout」——头部+盘口+成交列表场景下
 * 每秒创建销毁十几个定时器的开销归零。
 */

interface FlashEntry {
  expireAt: number
  clear: () => void
}

const FLASH_HEARTBEAT_MS = 60

const activeEntries = new Set<FlashEntry>()
let heartbeat: ReturnType<typeof setInterval> | null = null

function ensureHeartbeat() {
  if (heartbeat !== null) return
  heartbeat = setInterval(() => {
    const now = Date.now()
    for (const entry of activeEntries) {
      if (now >= entry.expireAt) {
        activeEntries.delete(entry)
        entry.clear()
      }
    }
    // 空转一段时间后自动停表，静止页面零开销
    if (activeEntries.size === 0) {
      clearInterval(heartbeat!)
      heartbeat = null
    }
  }, FLASH_HEARTBEAT_MS)
}

export function usePriceFlash(
  source: Ref<number | null | undefined>,
  duration = 120,
): { flash: Ref<FlashClass>; direction: Ref<FlashDirection | null> } {
  const flash = ref<FlashClass>('')
  const direction = ref<FlashDirection | null>(null)
  let entry: FlashEntry | null = null
  let prev: number | null = null

  function clearFlash() {
    flash.value = ''
  }

  function detach() {
    if (entry) {
      activeEntries.delete(entry)
      entry = null
    }
  }

  watch(source, (value) => {
    if (value === null || value === undefined || !Number.isFinite(value)) return
    if (prev !== null && value !== prev) {
      direction.value = value > prev ? 'up' : 'down'
      flash.value = direction.value === 'up' ? 'flash-up' : 'flash-down'
      detach()
      entry = { expireAt: Date.now() + duration, clear: clearFlash }
      activeEntries.add(entry)
      ensureHeartbeat()
    }
    prev = value
  })

  onScopeDispose(() => {
    detach()
    clearFlash()
  })

  return { flash, direction }
}
