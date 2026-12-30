<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import ImagePicker from '@/components/ImagePicker.vue'
import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'

type BlogCategory = components['schemas']['BlogCategory']

const route = useRoute()
const router = useRouter()
const categoryId = route.params.id ? Number(route.params.id) : null

const error = ref('')
const saving = ref(false)
const loading = ref(false)
const coverUrl = ref('')
const style = ref<Record<string, unknown> | null>(null)

const FONT_OPTIONS = [
  { value: '', label: '默认（跟随页面）' },
  { value: 'book-serif', label: 'Book Serif（书籍衬线）' },
  { value: 'book-read', label: 'Book Read（书籍正文）' },
  { value: 'songti', label: '宋体' },
  { value: 'kaiti', label: '楷体' },
  { value: 'heiti', label: '黑体' },
  { value: 'fangsong', label: '仿宋' },
]

const form = reactive({ name: '', cover: '', title_font: '', body_font: '' })

async function load() {
  if (!categoryId) return
  loading.value = true
  const { data, error: err } = await api.GET('/api/v1/admin/blog-categories')
  if (err) {
    error.value = apiMessage(err)
    loading.value = false
    return
  }
  const item = ((data?.data ?? []) as BlogCategory[]).find((row) => row.id === categoryId)
  if (!item) {
    error.value = '分类不存在'
    loading.value = false
    return
  }
  form.name = item.name ?? ''
  form.cover = item.cover_url ?? ''
  coverUrl.value = item.cover_url ?? ''
  style.value = (item.style as Record<string, unknown> | null) ?? null
  const stored = (style.value ?? {}) as Record<string, unknown>
  form.title_font = typeof stored.title_font === 'string' ? stored.title_font : ''
  form.body_font = typeof stored.body_font === 'string' ? stored.body_font : ''
  loading.value = false
}

async function save() {
  if (saving.value) return
  if (!form.name.trim()) {
    error.value = '请填写分类名称'
    return
  }
  saving.value = true
  error.value = ''
  const nextStyle: Record<string, unknown> = { ...(style.value ?? {}) }
  if (form.title_font) nextStyle.title_font = form.title_font
  else delete nextStyle.title_font
  if (form.body_font) nextStyle.body_font = form.body_font
  else delete nextStyle.body_font
  const payload = {
    name: form.name.trim(),
    cover_hash: form.cover.trim() || null,
    style: Object.keys(nextStyle).length > 0 ? nextStyle : null,
  }
  const result = categoryId
    ? await api.PATCH('/api/v1/admin/blog-categories/{category_id}', {
        params: { path: { category_id: categoryId } },
        body: payload,
      })
    : await api.POST('/api/v1/admin/blog-categories', { body: payload })
  saving.value = false
  if (result.error) {
    error.value = apiMessage(result.error)
    return
  }
  await router.push('/blog-categories')
}

onMounted(load)
</script>

<template>
  <section>
    <div class="page-bar">
      <div>
        <h1>
          {{ categoryId ? '编辑分类' : '新建分类' }}
          <Tip text="封面会归档到系统相册「博客分类封面卷」。" />
        </h1>
      </div>
      <RouterLink class="btn" to="/blog-categories">返回分类管理</RouterLink>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>

    <div class="panel">
      <p v-if="loading" class="muted">加载中…</p>
      <template v-else>
        <div class="field">
          <label>分类名称</label>
          <input v-model="form.name" placeholder="如：随笔" />
        </div>

        <div class="field">
          <label>分类封面（可选）</label>
          <ImagePicker
            v-model:hash="form.cover"
            v-model:url="coverUrl"
            purpose="cover"
            label="分类封面"
            hint="建议使用 3:2 横图，作为书架的封面展示。"
          />
        </div>

        <div class="field-row">
          <div class="field">
            <label>
              标题字体
              <Tip text="应用于书架封面与随笔详情页封面标题；留空时使用页面默认字体。" />
            </label>
            <select v-model="form.title_font">
              <option v-for="item in FONT_OPTIONS" :key="item.value" :value="item.value">
                {{ item.label }}
              </option>
            </select>
          </div>
          <div class="field">
            <label>
              正文字体
              <Tip text="应用于随笔详情页的章标题与正文；留空时使用页面默认字体。" />
            </label>
            <select v-model="form.body_font">
              <option v-for="item in FONT_OPTIONS" :key="item.value" :value="item.value">
                {{ item.label }}
              </option>
            </select>
          </div>
        </div>

        <button class="btn primary" type="button" :disabled="saving" @click="save">
          {{ saving ? '保存中…' : categoryId ? '保存修改' : '创建分类' }}
        </button>
      </template>
    </div>
  </section>
</template>
