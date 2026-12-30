<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'

type Album = components['schemas']['Album']

const router = useRouter()
const items = ref<Album[]>([])
const error = ref('')
const loading = ref(false)

async function load() {
  loading.value = true
  const { data, error: err } = await api.GET('/api/v1/admin/albums')
  loading.value = false
  if (err) {
    error.value = apiMessage(err)
    return
  }
  items.value = (data?.data ?? []) as Album[]
}

async function remove(item: Album) {
  if (!item.id || !window.confirm(`确认删除册「${item.name}」？`)) return
  const { error: err } = await api.DELETE('/api/v1/admin/albums/{album_id}', {
    params: { path: { album_id: item.id } },
  })
  if (err) {
    error.value = apiMessage(err)
    return
  }
  await load()
}

function viewVolumes(item: Album) {
  if (!item.id) return
  router.push({ name: 'album-volumes', query: { album_id: String(item.id) } })
}

onMounted(load)
</script>

<template>
  <section>
    <div class="page-bar">
      <div>
        <h1>
          相册管理
          <Tip text="册内仍有卷时无法删除；系统相册不允许改名或删除。" />
        </h1>
      </div>
      <div>
        <RouterLink class="btn" to="/albums/volumes">卷管理</RouterLink>
        <RouterLink class="btn primary" to="/albums/new">新建相册</RouterLink>
      </div>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>

    <div class="panel">
      <p v-if="loading" class="muted">加载中…</p>
      <p v-else-if="items.length === 0" class="muted">还没有相册。</p>
      <table v-else class="data-table">
        <thead>
          <tr>
            <th>封面</th>
            <th>名称</th>
            <th>描述</th>
            <th>卷数</th>
            <th>创建时间</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in items" :key="item.id">
            <td>
              <img v-if="item.cover_url" :src="item.cover_url" alt="" class="cover-thumb" />
              <span v-else class="muted">—</span>
            </td>
            <td>
              {{ item.name }}
              <span v-if="item.is_system" class="tag">系统</span>
            </td>
            <td class="muted">{{ item.description || '—' }}</td>
            <td>{{ item.volume_count }}</td>
            <td class="muted">{{ item.created_at?.slice(0, 10) }}</td>
            <td>
              <div class="row-actions">
                <button class="btn small" type="button" @click="viewVolumes(item)">查看卷</button>
                <RouterLink class="btn small" :to="`/albums/${item.id}/edit`">编辑</RouterLink>
                <button
                  class="btn small danger"
                  type="button"
                  :disabled="item.is_system || (item.volume_count ?? 0) > 0"
                  @click="remove(item)"
                >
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
