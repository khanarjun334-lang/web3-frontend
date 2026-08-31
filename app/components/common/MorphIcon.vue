<script setup lang="ts">
import { MorphIcon } from 'morphicons/vue'
import type { IconInput } from 'morphicons'

/**
 * 形变图标统一封装（morphicons/vue 薄壳）：
 * - data 为 Lucide IconNode 数据（lucide 数据包的 named export）
 * - reducedMotion="user"：尊重系统「减少动态效果」设置，形变退化为瞬切
 * - 颜色继承 currentColor，与 @lucide/vue 图标混用视觉一致
 * 仅用于低频状态切换（全屏、菜单开关、方向指示），高频列表禁用。
 */
withDefaults(
  defineProps<{
    data: IconInput
    size?: number
    strokeWidth?: number | string
    label?: string
  }>(),
  { size: 20, strokeWidth: 2, label: undefined },
)
</script>

<template>
  <MorphIcon
    :icon="data"
    :size="size"
    :stroke-width="strokeWidth"
    :label="label"
    reduced-motion="user"
    class="app-morph-icon"
  />
</template>

<style scoped>
.app-morph-icon {
  display: inline-block;
  vertical-align: middle;
  flex-shrink: 0;
}
</style>
