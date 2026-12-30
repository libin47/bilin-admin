<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import MarkdownEditor from '@/components/MarkdownEditor.vue'
import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'

type BlogCategory = components['schemas']['BlogCategory']
type AdminBlog = components['schemas']['AdminBlog']
type Footprint = components['schemas']['Footprint']

const route = useRoute()
const router = useRouter()
const blogId = route.params.id ? Number(route.params.id) : null

const categories = ref<BlogCategory[]>([])
const footprints = ref<Footprint[]>([])
const error = ref('')
const saving = ref(false)

const form = reactive({
  title: '',
  category_id: null as number | null,
  footprint_id: null as number | null,
  weather: '',
  mood: '',
  access_type: 'public',
  question: '',
  answers: '',
  user_ids: '',
  content_md: '',
  created_at: '',
})

function pad(value: number) {
  return String(value).padStart(2, '0')
}

function toLocalInput(value: Date) {
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`
}

function isoToLocalInput(value?: string | null) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return toLocalInput(date)
}

if (!blogId) {
  form.created_at = toLocalInput(new Date())
}

async function loadCategories() {
  const { data } = await api.GET('/api/v1/admin/blog-categories')
  categories.value = (data?.data ?? []) as BlogCategory[]
  const first = categories.value[0]
  if (!form.category_id && first?.id) {
    form.category_id = first.id
  }
}

async function loadFootprints() {
  const { data } = await api.GET('/api/v1/admin/footprints', {
    params: { query: { page_size: 200 } },
  })
  footprints.value = (data?.data?.items ?? []) as Footprint[]
}

function footprintLabel(item: Footprint) {
  const place = [item.city, item.district].filter(Boolean).join(' ')
  const name = item.title || item.tile_name || place || '未命名足迹'
  return item.arrive_date ? `${name}（${item.arrive_date}）` : name
}

async function loadBlog() {
  if (!blogId) return
  const { data, error: err } = await api.GET('/api/v1/admin/blogs/{blog_id}', {
    params: { path: { blog_id: blogId } },
  })
  if (err) {
    error.value = apiMessage(err)
    return
  }
  const blog = data?.data as AdminBlog
  form.title = blog.title ?? ''
  form.category_id = blog.category_id ?? null
  form.footprint_id = blog.footprint_id ?? null
  form.weather = blog.weather ?? ''
  form.mood = blog.mood ?? ''
  form.access_type = blog.access_type ?? 'public'
  form.content_md = blog.content_md ?? ''
  form.created_at = isoToLocalInput(blog.created_at)
  const payload = (blog.access_payload ?? {}) as Record<string, unknown>
  form.question = (payload.question as string) ?? ''
  form.answers = Array.isArray(payload.answers) ? (payload.answers as string[]).join(', ') : ''
  form.user_ids = Array.isArray(payload.user_ids) ? (payload.user_ids as number[]).join(', ') : ''
}

function buildAccessPayload() {
  if (form.access_type === 'question') {
    return {
      question: form.question.trim(),
      answers: form.answers
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    }
  }
  if (form.access_type === 'specified') {
    return {
      user_ids: form.user_ids
        .split(',')
        .map((item) => Number(item.trim()))
        .filter((item) => Number.isInteger(item) && item > 0),
    }
  }
  return null
}

async function save() {
  if (saving.value) return
  if (!form.created_at) {
    error.value = '请填写创建时间'
    return
  }
  const createdDate = new Date(form.created_at)
  if (Number.isNaN(createdDate.getTime())) {
    error.value = '创建时间格式不正确'
    return
  }
  saving.value = true
  error.value = ''
  const payload = {
    title: form.title.trim(),
    category_id: form.category_id ?? 0,
    content_md: form.content_md,
    weather: form.weather.trim() || null,
    mood: form.mood.trim() || null,
    footprint_id: form.footprint_id ?? null,
    access_type: form.access_type,
    access_payload: buildAccessPayload(),
    created_at: createdDate.toISOString(),
  }
  try {
    if (blogId) {
      const { error: err } = await api.PATCH('/api/v1/admin/blogs/{blog_id}', {
        params: { path: { blog_id: blogId } },
        body: payload,
      })
      if (err) throw new Error(apiMessage(err))
    } else {
      const { error: err } = await api.POST('/api/v1/admin/blogs', { body: payload })
      if (err) throw new Error(apiMessage(err))
    }
    await router.push('/blogs')
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '保存失败'
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  await Promise.all([loadCategories(), loadFootprints()])
  await loadBlog()
})
</script>

<template>
  <section>
    <div class="page-bar">
      <h1>{{ blogId ? '编辑随笔' : '新建随笔' }}</h1>
      <div>
        <RouterLink class="btn" to="/blogs">返回列表</RouterLink>
        <button class="btn primary" type="button" :disabled="saving" @click="save">
          {{ saving ? '保存中…' : '保存' }}
        </button>
      </div>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>

    <div class="panel">
      <div class="field-row">
        <div class="field">
          <label>标题</label>
          <input v-model="form.title" placeholder="随笔标题" />
        </div>
        <div class="field">
          <label>分类</label>
          <select v-model="form.category_id">
            <option v-for="item in categories" :key="item.id" :value="item.id">
              {{ item.name }}
            </option>
          </select>
        </div>
      </div>

      <div class="field-row blog-meta-row">
        <div class="field">
          <label>创建时间</label>
          <input v-model="form.created_at" type="datetime-local" />
        </div>
        <div class="field">
          <label>天气</label>
          <input v-model="form.weather" placeholder="如：晴" />
        </div>
        <div class="field">
          <label>心情</label>
          <input v-model="form.mood" placeholder="如：平静" />
        </div>
        <div class="field">
          <label>访问权限</label>
          <select v-model="form.access_type">
            <option value="public">公开</option>
            <option value="login">登录可见</option>
            <option value="verified">审核通过可见</option>
            <option value="question">答题可见</option>
            <option value="specified">指定读者</option>
            <option value="hidden">仅主人</option>
          </select>
        </div>
        <div class="field">
          <label>
            关联足迹
            <Tip text="关联后，读者可以在随笔页的书签栏进入该足迹下的全部随笔。" />
          </label>
          <select v-model="form.footprint_id">
            <option :value="null">不关联足迹</option>
            <option v-for="item in footprints" :key="item.id" :value="item.id ?? null">
              {{ footprintLabel(item) }}
            </option>
          </select>
        </div>
      </div>

      <div v-if="form.access_type === 'question'" class="field-row">
        <div class="field">
          <label>问题</label>
          <input v-model="form.question" placeholder="读者需要回答的问题" />
        </div>
        <div class="field">
          <label>答案（逗号分隔，任一匹配即可）</label>
          <input v-model="form.answers" placeholder="麦田, 稻田" />
        </div>
      </div>

      <div v-if="form.access_type === 'specified'" class="field">
        <label>指定读者 user_id（逗号分隔）</label>
        <input v-model="form.user_ids" placeholder="2, 3" />
      </div>

      <div class="field">
        <label>
          正文
          <Tip text="支持拖拽图片上传，图片会走图床并自动归档到「博客图片卷」。" />
        </label>
        <MarkdownEditor v-model="form.content_md" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.blog-meta-row {
  grid-template-columns: repeat(5, minmax(0, 1fr));
}

.blog-meta-row .field {
  min-width: 0;
}

.blog-meta-row input,
.blog-meta-row select {
  width: 100%;
  min-width: 0;
}

@media (max-width: 1100px) {
  .blog-meta-row {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .blog-meta-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
