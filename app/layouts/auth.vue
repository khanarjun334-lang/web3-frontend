<template>
  <div class="auth-shell">
    <div class="auth-glow" aria-hidden="true"></div>
    <slot />
  </div>
</template>

<style scoped>
.auth-shell {
  position: relative;
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
  background: var(--color-bg);
  overflow: hidden;
}

/* 黑底 + 翡翠光晕背景图：与首页黑幕同语言 */
.auth-glow {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: url('/images/auth-bg.webp') center / cover no-repeat, #000;
  opacity: 0.9;
}
</style>