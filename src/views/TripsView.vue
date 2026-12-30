<script setup lang="ts">
import { onMounted, ref } from 'vue'

import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'

type TripBrief = components['schemas']['TripBrief']

const items = ref<TripBrief[]>([])
const error = ref('')
const loading = ref(false)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const { data, error: err } = await api.GET('/api/v1/admin/trips', {
      params: { query: { page_size: 100 } },
    })
    if (err) throw new Error(apiMessage(err))
    items.value = (data?.data?.items ?? []) as TripBrief[]
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '加载失败'
  } finally {
    loading.value = false
  }
}

async function remove(item: TripBrief) {
  if (!item.id || !window.confirm(`确认删除行程「${item.name}」？`)) return
  const { error: err } = await api.DELETE('/api/v1/admin/trips/{trip_id}', {
    params: { path: { trip_id: item.id } },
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
          行程
          <Tip text="行程下有足迹时不能删除；足迹只在足迹页面关联，行程页仅调整顺序。" />
        </h1>
      </div>
      <div>
        <RouterLink class="btn" to="/footprints">足迹管理</RouterLink>
        <RouterLink class="btn primary" to="/trips/new">新增行程</RouterLink>
      </div>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>

    <div class="panel">
      <p v-if="loading" class="muted">加载中…</p>
      <p v-else-if="items.length === 0" class="muted">还没有行程。</p>
      <table v-else class="data-table">
        <thead>
          <tr>
            <th>封面</th>
            <th>名称</th>
            <th>开始</th>
            <th>结束</th>
            <th>足迹</th>
            <th>创建 / 修改</th>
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
                style="width: 64px; height: 40px; object-fit: cover; border-radius: 6px"
              />
              <span v-else class="muted">缺图</span>
            </td>
            <td>{{ item.name }}</td>
            <td class="muted">{{ item.start_date ?? '—' }}</td>
            <td class="muted">{{ item.end_date ?? '至今' }}</td>
            <td>{{ item.footprint_count ?? 0 }} 站</td>
            <td class="muted">
              {{ item.created_at?.slice(0, 10) }} / {{ item.updated_at?.slice(0, 10) }}
            </td>
            <td>
              <RouterLink class="btn" :to="`/trips/${item.id}/edit`">编辑 / 排序</RouterLink>
              <button class="btn danger" type="button" @click="remove(item)">删除</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
