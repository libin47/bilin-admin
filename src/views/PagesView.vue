<script setup lang="ts">
import { onMounted, ref } from 'vue'

import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'

type Page = components['schemas']['Page']

const items = ref<Page[]>([])
const error = ref('')
const loading = ref(false)

async function load() {
  loading.value = true
  const { data, error: err } = await api.GET('/api/v1/admin/pages')
  loading.value = false
  if (err) {
    error.value = apiMessage(err)
    return
  }
  items.value = (data?.data ?? []) as Page[]
}

async function remove(page: Page) {
  if (!page.id || !window.confirm(`确认删除页面「${page.title}」？`)) return
  const { error: err } = await api.DELETE('/api/v1/admin/pages/{page_id}', {
    params: { path: { page_id: page.id } },
  })
  if (err) {
    error.value = apiMessage(err)
    return
  }
  await load()
}

async function move(index: number, direction: number) {
  const target = index + direction
  if (target < 0 || target >= items.value.length) return
  const ordered = [...items.value]
  const [moved] = ordered.splice(index, 1)
  if (!moved) return
  ordered.splice(target, 0, moved)
  const ids = ordered.map((item) => item.id).filter((id): id is number => Boolean(id))
  const { error: err } = await api.PUT('/api/v1/admin/pages/order', { body: { ids } })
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
          页面管理
          <Tip text="path 不能与前端路由冲突（如 albums、timeline）；排序决定「关于」菜单中的顺序。" />
        </h1>
      </div>
      <RouterLink class="btn primary" to="/pages/new">新建页面</RouterLink>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>

    <div class="panel">
      <p v-if="loading" class="muted">加载中…</p>
      <p v-else-if="items.length === 0" class="muted">还没有页面。</p>
      <table v-else class="data-table">
        <thead>
          <tr>
            <th>排序</th>
            <th>标题</th>
            <th>路径</th>
            <th>创建 / 修改</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="(page, index) in items" :key="page.id">
            <td>
              <button class="btn small" type="button" :disabled="index === 0" @click="move(index, -1)">
                ↑
              </button>
              <button
                class="btn small"
                type="button"
                :disabled="index === items.length - 1"
                @click="move(index, 1)"
              >
                ↓
              </button>
            </td>
            <td>{{ page.title }}</td>
            <td class="muted">/{{ page.path }}</td>
            <td class="muted">
              {{ page.created_at?.slice(0, 10) }} / {{ page.updated_at?.slice(0, 10) }}
            </td>
            <td>
              <div class="row-actions">
                <RouterLink class="btn small" :to="`/pages/${page.id}/edit`">编辑</RouterLink>
                <button class="btn small danger" type="button" @click="remove(page)">删除</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.row-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
</style>
