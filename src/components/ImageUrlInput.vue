<script setup lang="ts">
import { ref } from 'vue'

withDefaults(
  defineProps<{
    label?: string
    placeholder?: string
  }>(),
  {
    label: '使用 URL',
    placeholder: '粘贴图床图片 URL',
  },
)

const emit = defineEmits<{
  (event: 'apply', value: string): void
}>()

const value = ref('')
const error = ref('')

function apply() {
  const text = value.value.trim()
  error.value = ''
  if (!text) {
    error.value = '请填写图床图片 URL'
    return
  }
  try {
    const parsed = new URL(text)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      error.value = '仅支持 http 或 https 图片地址'
      return
    }
  } catch {
    error.value = '请输入完整的 http(s) 图床图片地址'
    return
  }
  emit('apply', text)
  value.value = ''
}
</script>

<template>
  <div class="url-input">
    <input
      v-model="value"
      type="url"
      :placeholder="placeholder"
      @keydown.enter.prevent="apply"
    />
    <button class="btn" type="button" @click="apply">{{ label }}</button>
    <span v-if="error" class="error">{{ error }}</span>
  </div>
</template>

<style scoped>
.url-input {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 8px;
}

.url-input input {
  flex: 1;
  min-width: 180px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--border-strong);
  background: #ffffff;
  color: var(--text, var(--text));
  font-size: 12px;
}

.error {
  width: 100%;
  color: var(--danger);
  font-size: 12px;
}
</style>
