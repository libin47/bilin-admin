<script setup lang="ts">
import { computed, ref } from 'vue'

import Tip from '@/components/Tip.vue'
import { uploadImage } from '@/api/upload'

const props = withDefaults(
  defineProps<{
    hash?: string | null
    url?: string | null
    label?: string
    purpose?: string
    aspect?: string
    hint?: string
    rounded?: boolean
  }>(),
  {
    hash: '',
    url: '',
    label: '图片',
    purpose: 'system',
    aspect: '16 / 9',
    hint: '支持 JPG / PNG / WebP 上传后自动去重，也可粘贴已配置图床域名的图片 URL',
    rounded: false,
  },
)

const emit = defineEmits<{
  (event: 'update:hash', value: string): void
  (event: 'update:url', value: string): void
}>()

const uploading = ref(false)
const error = ref('')
const sizeText = ref('')
const urlInput = ref('')

const hasImage = computed(() => Boolean(props.url || props.hash))

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

async function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  uploading.value = true
  error.value = ''
  try {
    const image = await uploadImage(file, props.purpose)
    emit('update:hash', image.hash)
    emit('update:url', image.thumb400 ?? image.url)
    sizeText.value = `${image.width}×${image.height} · ${formatSize(image.size)}`
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '图片上传失败'
  } finally {
    uploading.value = false
  }
}

function applyUrl() {
  const value = urlInput.value.trim()
  error.value = ''
  if (!value) {
    error.value = '请填写图床图片 URL'
    return
  }
  try {
    const parsed = new URL(value)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      error.value = '仅支持 http 或 https 图片地址'
      return
    }
  } catch {
    error.value = '请输入完整的 http(s) 图床图片地址'
    return
  }
  emit('update:hash', value)
  emit('update:url', value)
  sizeText.value = ''
  urlInput.value = ''
}

function clear() {
  emit('update:hash', '')
  emit('update:url', '')
  sizeText.value = ''
  error.value = ''
  urlInput.value = ''
}
</script>

<template>
  <div class="image-picker">
    <div
      class="preview"
      :class="{ rounded, empty: !url }"
      :style="{ aspectRatio: aspect }"
    >
      <img v-if="url" :src="url" :alt="label" />
      <span v-else class="placeholder">{{ uploading ? '上传中…' : '暂无图片' }}</span>
    </div>
    <div class="controls">
      <label class="btn upload-btn" :class="{ disabled: uploading }">
        {{ uploading ? '上传中…' : hasImage ? '更换图片' : '上传图片' }}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          :disabled="uploading"
          @change="onFile"
        />
      </label>
      <button
        v-if="hasImage"
        class="btn danger"
        type="button"
        :disabled="uploading"
        @click="clear"
      >
        清除
      </button>
      <span v-if="sizeText" class="size">{{ sizeText }}</span>
      <Tip v-if="hint" :text="hint" />
    </div>
    <div class="url-row">
      <input
        v-model="urlInput"
        type="url"
        placeholder="粘贴图床图片 URL"
        @keydown.enter.prevent="applyUrl"
      />
      <button class="btn" type="button" :disabled="uploading" @click="applyUrl">
        使用 URL
      </button>
    </div>
    <p v-if="error" class="error">{{ error }}</p>
  </div>
</template>

<style scoped>
.image-picker {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.preview {
  position: relative;
  width: 100%;
  max-width: 260px;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid var(--border-strong);
  background: #ffffff;
  display: grid;
  place-items: center;
}

.preview.rounded {
  border-radius: 50%;
  max-width: 128px;
}

.preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.placeholder {
  color: var(--muted);
  font-size: 12px;
}

.controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.upload-btn {
  position: relative;
  overflow: hidden;
}

.upload-btn.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.upload-btn input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}

.upload-btn.disabled input {
  cursor: not-allowed;
}

.size {
  color: var(--muted);
  font-size: 12px;
}

.url-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.url-row input {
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
  margin: 0;
  color: var(--danger);
  font-size: 12px;
}
</style>
