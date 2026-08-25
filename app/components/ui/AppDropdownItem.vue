<script setup lang="ts">
withDefaults(
  defineProps<{
    href?: string
    disabled?: boolean
    danger?: boolean
  }>(),
  { href: undefined, disabled: false, danger: false },
)
</script>

<template>
  <component
    :is="href ? 'a' : 'button'"
    class="app-dropdown-item"
    :class="{ 'is-danger': danger }"
    :href="href"
    :type="href ? undefined : 'button'"
    role="menuitem"
    :tabindex="-1"
    :disabled="!href && disabled ? true : undefined"
    :aria-disabled="href && disabled ? 'true' : undefined"
  >
    <slot />
  </component>
</template>
