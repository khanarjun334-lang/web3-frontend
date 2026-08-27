<script setup lang="ts">
withDefaults(
  defineProps<{
    title?: string
    /** 紧凑内边距（终端密度场景） */
    dense?: boolean
    /** 无内边距（表格/图表等自管理布局） */
    flush?: boolean
  }>(),
  { title: undefined, dense: false, flush: false },
)
</script>

<template>
  <section class="app-panel">
    <header v-if="title || $slots.actions" class="panel-head">
      <h3 v-if="title" class="panel-title">{{ title }}</h3>
      <div class="panel-actions">
        <slot name="actions" />
      </div>
    </header>

    <div class="panel-body" :class="{ 'is-dense': dense, 'is-flush': flush }">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.app-panel {
  display: flex;
  flex-direction: column;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  /* 面板顶部内侧微光照，建立空间层级 */
  box-shadow: inset 0 1px 0 var(--border-highlight);
}

.panel-head {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-2) var(--space-3);
  border-bottom: 1px solid var(--color-border);
}

.panel-title {
  margin: 0;
  /* Eyebrow 语言：小号灰字 + 字距，让面板标题退到内容之后（盘口/成交/委托全站统一） */
  font-size: var(--text-caption);
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--color-text-secondary);
}

.panel-actions {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}

.panel-body {
  flex: 1 1 auto;
  min-height: 0;
  padding: var(--space-4);
}

.panel-body.is-dense {
  padding: var(--space-3);
}

.panel-body.is-flush {
  padding: 0;
}
</style>
