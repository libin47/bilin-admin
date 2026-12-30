<script setup lang="ts">
import { onMounted, ref } from 'vue'

import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'

type BlogCategory = components['schemas']['BlogCategory']

const items = ref<BlogCategory[]>([])
const error = ref('')
const loading = ref(false)

async function load() {
  loading.value = true
  const { data, error: err } = await api.GET('/api/v1/admin/blog-categories')
  loading.value = false
  if (err) {
    error.value = apiMessage(err)
    return
  }
  items.value = (data?.data ?? []) as BlogCategory[]
}

async function remove(item: BlogCategory) {
  if (!item.id || !window.confirm(`确认删除分类「${item.name}」？`)) return
  const { error: err } = await api.DELETE('/api/v1/admin/blog-categories/{category_id}', {
    params: { path: { category_id: item.id } },
  })
  if (err) {
    error.value = apiMessage(err)
    return
  }
  await load()
}

onMounted(load)
</script>

<template>
  <section>
    <div class="page-bar">
      <div>
        <h1>
          分类管理
          <Tip text="分类下有随笔时无法删除。" />
        </h1>
      </div>
      <RouterLink class="btn primary" to="/blog-categories/new">新建分类</RouterLink>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>

    <div class="panel">
      <p v-if="loading" class="muted">加载中…</p>
      <p v-else-if="items.length === 0" class="muted">还没有分类。</p>
      <table v-else class="data-table">
        <thead>
          <tr>
            <th>封面</th>
            <th>名称</th>
            <th>随笔数</th>
            <th>创建时间</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in items" :key="item.id">
            <td>
              <img
                v-if="item.cover_url"
                :src="item.cover_url"
                alt=""
                class="cover-thumb"
              />
              <span v-else class="muted">—</span>
            </td>
            <td>{{ item.name }}</td>
            <td>{{ item.blog_count }}</td>
            <td class="muted">{{ item.created_at?.slice(0, 10) }}</td>
            <td>
              <div class="row-actions">
                <RouterLink class="btn small" :to="`/blog-categories/${item.id}/edit`">
                  编辑
                </RouterLink>
                <RouterLink
                  class="btn small"
                  :to="{ path: '/blogs', query: { category_id: String(item.id) } }"
                >
                  查看随笔
                </RouterLink>
                <button class="btn small danger" type="button" @click="remove(item)">
                  删除
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.cover-thumb {
  width: 64px;
  height: 42px;
  object-fit: cover;
  border-radius: 6px;
  display: block;
}

.row-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
</style>
