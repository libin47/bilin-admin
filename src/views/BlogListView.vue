<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'

type AdminBlog = components['schemas']['AdminBlog']
type Footprint = components['schemas']['Footprint']
type BlogCategory = components['schemas']['BlogCategory']

const route = useRoute()
const router = useRouter()
const items = ref<AdminBlog[]>([])
const categories = ref<BlogCategory[]>([])
const footprintName = ref('')
const error = ref('')
const loading = ref(false)

const footprintId = computed(() => {
  const raw = Number(route.query.footprint_id)
  return raw ? raw : null
})

const categoryId = computed(() => {
  const raw = Number(route.query.category_id)
  return raw ? raw : null
})

function changeCategory(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  const query = { ...route.query }
  if (value) query.category_id = value
  else delete query.category_id
  void router.replace({ path: '/blogs', query })
}

async function loadFootprintName() {
  if (!footprintId.value) {
    footprintName.value = ''
    return
  }
  const { data, error: err } = await api.GET('/api/v1/admin/footprints/{footprint_id}', {
    params: { path: { footprint_id: footprintId.value } },
  })
  if (err) {
    footprintName.value = ''
    return
  }
  const item = data?.data as Footprint | undefined
  if (!item) {
    footprintName.value = ''
    return
  }
  const place = [item.city, item.district].filter(Boolean).join(' ')
  footprintName.value = item.title || item.tile_name || place || '未命名足迹'
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const { data, error: err } = await api.GET('/api/v1/admin/blogs', {
      params: {
        query: {
          page_size: 100,
          footprint_id: footprintId.value ?? undefined,
          category_id: categoryId.value ?? undefined,
        },
      },
    })
    if (err) throw new Error(apiMessage(err))
    items.value = (data?.data?.items ?? []) as AdminBlog[]
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '加载失败'
  } finally {
    loading.value = false
  }
}

async function loadCategories() {
  const { data } = await api.GET('/api/v1/admin/blog-categories')
  categories.value = (data?.data ?? []) as BlogCategory[]
}

const categoryName = computed(
  () => categories.value.find((item) => item.id === categoryId.value)?.name ?? '',
)

async function remove(item: AdminBlog) {
  if (!item.id || !window.confirm(`确认删除《${item.title}》？`)) return
  const { error: err } = await api.DELETE('/api/v1/admin/blogs/{blog_id}', {
    params: { path: { blog_id: item.id } },
  })
  if (err) {
    error.value = apiMessage(err)
    return
  }
  await load()
}

onMounted(() => {
  void loadCategories()
  void loadFootprintName()
  void load()
})
watch([footprintId, categoryId], () => {
  void loadFootprintName()
  void load()
})
</script>

<template>
  <section>
    <div class="page-bar">
      <div>
        <h1>
          随笔
          <Tip text="正文图片会自动归档进「博客图片卷」。" />
        </h1>
      </div>
      <div>
        <RouterLink class="btn" to="/blog-categories">分类管理</RouterLink>
        <RouterLink class="btn primary" to="/blogs/new">新建随笔</RouterLink>
      </div>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>

    <div class="panel filter-panel">
      <div class="field">
        <label>按分类筛选</label>
        <select :value="categoryId ?? ''" @change="changeCategory">
          <option value="">全部分类</option>
          <option v-for="item in categories" :key="item.id" :value="item.id">
            {{ item.name }}（{{ item.blog_count ?? 0 }}）
          </option>
        </select>
      </div>
    </div>

    <p v-if="footprintId" class="hint">
      正在查看关联足迹「{{ footprintName || `#${footprintId}` }}」的随笔。
      <RouterLink to="/blogs">清除筛选</RouterLink>
    </p>
    <p v-if="categoryId" class="hint">
      正在查看分类「{{ categoryName || `#${categoryId}` }}」下的随笔。
      <RouterLink to="/blogs">清除筛选</RouterLink>
    </p>

    <div class="panel">
      <p v-if="loading" class="muted">加载中…</p>
      <p v-else-if="items.length === 0" class="muted">还没有随笔。</p>
      <table v-else class="data-table">
        <thead>
          <tr>
            <th>标题</th>
            <th>分类</th>
            <th>权限</th>
            <th>浏览</th>
            <th>创建时间</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in items" :key="item.id">
            <td>{{ item.title }}</td>
            <td>{{ item.category_name }}</td>
            <td class="muted">{{ item.access_type }}</td>
            <td>{{ item.views }}</td>
            <td class="muted">{{ item.created_at?.slice(0, 10) }}</td>
            <td>
              <div class="row-actions">
                <RouterLink class="btn small" :to="`/blogs/${item.id}/edit`">编辑</RouterLink>
                <button class="btn small danger" type="button" @click="remove(item)">删除</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.filter-panel {
  margin-bottom: 16px;
  padding: 14px 18px;
}

.filter-panel .field {
  margin-bottom: 0;
  max-width: 320px;
}

.row-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
</style>
