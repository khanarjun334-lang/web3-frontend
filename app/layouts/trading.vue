<script setup lang="ts">
import AppHeader from '~/components/common/AppHeader.vue'
</script>

<template>
  <div class="trading-shell">
    <AppHeader />
    <main class="trading-main">
      <slot />
    </main>
  </div>
</template>

<style scoped>
.trading-shell {
  height: 100vh;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.trading-main {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}

@media (max-width: 700px) {
  .trading-shell {
    height: auto;
    overflow: visible;
  }

  .trading-main {
    overflow: visible;
  }
}
</style>