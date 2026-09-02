<script setup lang="ts">
defineProps<{ step: number; status: string }>()
</script>
<template>
  <div class="kyc-stepper">
    <span>Step {{ step }} — {{ status }}</span>
  </div>
</template>
