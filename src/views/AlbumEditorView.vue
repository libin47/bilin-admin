<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import ImagePicker from '@/components/ImagePicker.vue'
import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'

type Album = components['schemas']['Album']

const route = useRoute()
const router = useRouter()
const albumId = route.params.id ? Number(route.params.id) : null

const error = ref('')
const saving = ref(false)
const loading = ref(false)
const coverUrl = ref('')
const isSystem = ref(false)

const form = reactive({ name: '', description: '', cover: '' })

async function load() {
  if (!albumId) return
  loading.value = true
  const { data, error: err } = await api.GET('/api/v1/admin/albums')
  if (err) {
    error.value = apiMessage(err)
    loading.value = false
    return
  }
  const item = ((data?.data ?? []) as Album[]).find((row) => row.id === albumId)
  if (!item) {
    error.value = '相册不存在'
    loading.value = false
    return
  }
  form.name = item.name ?? ''
  form.description = item.description ?? ''
  form.cover = item.cover_url ?? ''
  coverUrl.value = item.cover_url ?? ''
  isSystem.value = Boolean(item.is_system)
  loading.value = false
}

async function save() {
  if (saving.value) return
  if (!form.name.trim()) {
    error.value = '请填写相册名称'
    return
  }
  saving.value = true
  error.value = ''
  const payload = {
    name: form.name.trim(),
    description: form.description.trim() || null,
    cover_hash: form.cover.trim() || null,
  }
  const result = albumId
    ? await api.PATCH('/api/v1/admin/albums/{album_id}', {
        params: { path: { album_id: albumId } },
        body: payload,
      })
    : await api.POST('/api/v1/admin/albums', { body: payload })
  saving.value = false
  if (result.error) {
    error.value = apiMessage(result.error)
    return
  }
  await router.push('/albums')
}

onMounted(load)
</script>

<template>
  <section>
    <div class="page-bar">
      <div>
        <h1>
          {{ albumId ? '编辑相册' : '新建相册' }}
          <Tip text="封面会归档到系统相册「相册封面卷」；册内有卷时不能删除。" />
        </h1>
      </div>
      <RouterLink class="btn" to="/albums">返回相册管理</RouterLink>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>

    <div class="panel">
      <p v-if="loading" class="muted">加载中…</p>
      <template v-else>
        <div class="field-row">
          <div class="field">
            <label>相册名称</label>
            <input v-model="form.name" :disabled="isSystem" placeholder="如：山野四季" />
          </div>
          <div class="field">
            <label>描述</label>
            <input v-model="form.description" placeholder="可选，纯文本" />
          </div>
        </div>
        <p v-if="isSystem" class="hint">系统相册名称不可修改。</p>

        <div class="field">
          <label>相册封面（可选）</label>
          <ImagePicker
            v-model:hash="form.cover"
            v-model:url="coverUrl"
            purpose="cover"
            label="相册封面"
            hint="作为相册展览页的封面展示。"
          />
        </div>

        <button class="btn primary" type="button" :disabled="saving" @click="save">
          {{ saving ? '保存中…' : albumId ? '保存修改' : '创建相册' }}
        </button>
      </template>
    </div>
  </section>
</template>
