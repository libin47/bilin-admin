<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import MarkdownEditor from '@/components/MarkdownEditor.vue'
import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'

type Page = components['schemas']['Page']

const route = useRoute()
const router = useRouter()
const pageId = computed(() => {
  const raw = route.params.id
  const text = Array.isArray(raw) ? raw[0] : raw
  const id = Number(text)
  return Number.isInteger(id) && id > 0 ? id : null
})

const error = ref('')
const saving = ref(false)
const loading = ref(Boolean(pageId.value))
const ready = ref(!pageId.value)

const form = reactive({ title: '', path: '', content_md: '' })

function resetForm() {
  form.title = ''
  form.path = ''
  form.content_md = ''
}

async function load() {
  error.value = ''
  const id = pageId.value
  if (!id) {
    resetForm()
    loading.value = false
    ready.value = true
    return
  }
  loading.value = true
  ready.value = false
  try {
    const { data, error: err } = await api.GET('/api/v1/admin/pages/{page_id}', {
      params: { path: { page_id: id } },
    })
    if (err) throw new Error(apiMessage(err))
    const item = data?.data as Page | undefined
    if (!item) throw new Error('页面不存在')
    form.title = item.title ?? ''
    form.path = item.path ?? ''
    form.content_md = item.content_md ?? ''
    ready.value = true
  } catch (cause) {
    resetForm()
    error.value = cause instanceof Error ? cause.message : '页面加载失败'
  } finally {
    loading.value = false
  }
}

async function save() {
  if (saving.value) return
  if (!form.title.trim() || !form.path.trim()) {
    error.value = '请填写标题与路径'
    return
  }
  saving.value = true
  error.value = ''
  const base = {
    title: form.title.trim(),
    path: form.path.trim(),
    content_md: form.content_md,
  }
  const result = pageId.value
    ? await api.PATCH('/api/v1/admin/pages/{page_id}', {
        params: { path: { page_id: pageId.value } },
        body: base,
      })
    : await api.POST('/api/v1/admin/pages', { body: { ...base, sort: 0 } })
  saving.value = false
  if (result.error) {
    error.value = apiMessage(result.error)
    return
  }
  await router.push('/pages')
}

watch(
  () => route.params.id,
  () => {
    void load()
  },
)

onMounted(load)
</script>

<template>
  <section>
    <div class="page-bar">
      <div>
        <h1>
          {{ pageId ? '编辑页面' : '新建页面' }}
          <Tip text="页面统一挂载在 /about/<路径> 下，路径为单段小写字母数字连字符（如 about-me）；正文图片归档到「页面卷」。" />
        </h1>
        <p class="sub" v-if="error">页面数据未能加载，请重试或返回列表。</p>
      </div>
      <div>
        <RouterLink class="btn" to="/pages">返回页面管理</RouterLink>
        <button class="btn primary" type="button" :disabled="saving" @click="save">
          {{ saving ? '保存中…' : pageId ? '保存修改' : '创建页面' }}
        </button>
      </div>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>

    <div class="panel">
      <p v-if="loading" class="muted">加载中…</p>
      <template v-else-if="ready">
        <div class="field-row">
          <div class="field">
            <label>标题</label>
            <input v-model="form.title" placeholder="如：关于我" />
          </div>
          <div class="field">
            <label>路径（单段小写，访问地址为 /about/路径）</label>
            <input v-model="form.path" placeholder="about-me" />
          </div>
        </div>

        <div class="field">
          <label>正文</label>
          <MarkdownEditor :key="pageId ?? 'new'" v-model="form.content_md" />
        </div>
      </template>
    </div>
  </section>
</template>
