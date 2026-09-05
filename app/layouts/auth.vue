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

/* 黑底 + 翡翠辉光：与首页黑幕同语言 */
.auth-glow {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(720px 520px at 18% 12%, rgba(23, 212, 162, 0.10), transparent 65%),
    radial-gradient(640px 480px at 84% 88%, rgba(23, 212, 162, 0.07), transparent 65%),
    radial-gradient(900px 560px at 50% 50%, rgba(23, 212, 162, 0.03), transparent 70%);
}
</style>