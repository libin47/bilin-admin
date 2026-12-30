<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const title = computed(() => (route.meta.title as string | undefined) ?? '功能')
</script>

<template>
  <section class="placeholder">
    <h1>{{ title }}</h1>
    <p>该模块将在后续里程碑实现，当前为 M0 路由与布局骨架。</p>
  </section>
</template>

<style scoped>
.placeholder {
  padding: 32px;
  border-radius: 12px;
  border: 1px dashed var(--border-strong);
  background: #ffffff;
}

h1 {
  margin: 0 0 8px;
  font-size: 20px;
}

p {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
}
</style>
