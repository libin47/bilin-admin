<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'

import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'

type Footprint = components['schemas']['Footprint']
type TripBrief = components['schemas']['TripBrief']

const items = ref<Footprint[]>([])
const trips = ref<TripBrief[]>([])
const tripId = ref('')
const type = ref('')
const error = ref('')
const loading = ref(false)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const { data, error: err } = await api.GET('/api/v1/admin/footprints', {
      params: {
        query: {
          page_size: 200,
          trip_id: tripId.value ? Number(tripId.value) : undefined,
          type: type.value || undefined,
        },
      },
    })
    if (err) throw new Error(apiMessage(err))
    items.value = (data?.data?.items ?? []) as Footprint[]
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '加载失败'
  } finally {
    loading.value = false
  }
}

async function loadTrips() {
  const { data } = await api.GET('/api/v1/admin/trips', {
    params: { query: { page_size: 100 } },
  })
  trips.value = (data?.data?.items ?? []) as TripBrief[]
}

async function remove(item: Footprint) {
  if (!item.id || !window.confirm(`确认删除足迹「${item.title || item.city}」？`)) return
  const { error: err } = await api.DELETE('/api/v1/admin/footprints/{footprint_id}', {
    params: { path: { footprint_id: item.id } },
  })
  if (err) {
    error.value = apiMessage(err)
    return
  }
  await load()
}

function typeLabel(item: Footprint) {
  if (item.current) return '当前常驻'
  return item.type === 'stay' ? '常驻' : '旅行'
}

watch([tripId, type], load)

onMounted(async () => {
  await Promise.all([load(), loadTrips()])
})
</script>

<template>
  <section>
    <div class="page-bar">
      <div>
        <h1>
          足迹
          <Tip text="足迹必须属于一个行程；新增时自动追加到行程末尾。被随笔关联的足迹不能删除。" />
        </h1>
      </div>
      <div>
        <RouterLink class="btn" to="/trips">行程管理</RouterLink>
        <RouterLink class="btn primary" to="/footprints/new">新增足迹</RouterLink>
      </div>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>

    <div class="panel" style="margin-bottom: 16px">
      <div class="field-row">
        <div class="field">
          <label>按行程筛选</label>
          <select v-model="tripId">
            <option value="">全部行程</option>
            <option v-for="trip in trips" :key="trip.id" :value="trip.id">
              {{ trip.name }}（{{ trip.footprint_count }}）
            </option>
          </select>
        </div>
        <div class="field">
          <label>类型</label>
          <select v-model="type">
            <option value="">全部</option>
            <option value="travel">旅行</option>
            <option value="stay">常驻</option>
          </select>
        </div>
      </div>
    </div>

    <div class="panel">
      <p v-if="loading" class="muted">加载中…</p>
      <p v-else-if="items.length === 0" class="muted">还没有足迹。</p>
      <table v-else class="data-table">
        <thead>
          <tr>
            <th>类型</th>
            <th>标题</th>
            <th>城市</th>
            <th>抵达时间</th>
            <th>所属行程</th>
            <th>关联随笔</th>
            <th>创建 / 修改</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in items" :key="item.id">
            <td>{{ typeLabel(item) }}</td>
            <td>{{ item.title || item.tile_name || '—' }}</td>
            <td>{{ [item.city, item.district].filter(Boolean).join(' · ') }}</td>
            <td class="muted">
              {{ item.arrive_date }} — {{ item.leave_date ?? '至今' }}
            </td>
            <td>
              <RouterLink :to="`/trips/${item.trip_id}/edit`">
                {{ item.trip_name ?? '—' }}
              </RouterLink>
            </td>
            <td>
              <RouterLink
                v-if="item.blog_count"
                :to="`/blogs?footprint_id=${item.id}`"
              >
                {{ item.blog_count }} 篇
              </RouterLink>
              <span v-else class="muted">0</span>
            </td>
            <td class="muted">
              {{ item.created_at?.slice(0, 10) }} / {{ item.updated_at?.slice(0, 10) }}
            </td>
            <td>
              <RouterLink class="btn" :to="`/footprints/${item.id}/edit`">编辑</RouterLink>
              <button class="btn danger" type="button" @click="remove(item)">删除</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
