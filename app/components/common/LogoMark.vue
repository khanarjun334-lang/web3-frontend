<script setup lang="ts">
withDefaults(
  defineProps<{
    size?: number
  }>(),
  { size: 28 },
)
</script>

<template>
  <svg
    class="logo-mark"
    :width="size"
    :height="size"
    viewBox="0 0 32 32"
    fill="currentColor"
    aria-hidden="true"
  >
    <!-- D+E interlock — 12deg chamfer, geometric, institutional -->
    <g fill-rule="evenodd">
      <path d="M6 7 H18 L22 10 V21 L18 25 H6 Z M10 12 H15.5 L17.5 14 V17.5 L15.5 19.5 H10 Z" />
      <path d="M11.5 9.5 H24 L26.5 11.5 H14 Z" />
      <path d="M18 9.5 H26.5 L28.5 11.5 H18 V13.5 H23 L25 15 H18 V17 H23 L25 19 H18 V21 H26.5 L28.5 23 H18 Z" />
    </g>
  </svg>
</template>

<style scoped>
.logo-mark {
  display: block;
  flex: 0 0 auto;
}
</style>
