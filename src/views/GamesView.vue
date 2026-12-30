<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'

import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'

type AdminGame = components['schemas']['AdminGameBrief']
type GameTag = components['schemas']['GameTag']

const items = ref<AdminGame[]>([])
const tags = ref<GameTag[]>([])
const tag = ref('')
const status = ref('')
const error = ref('')
const loading = ref(false)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const { data, error: err } = await api.GET('/api/v1/admin/games', {
      params: {
        query: {
          page_size: 100,
          tag: tag.value || undefined,
          status: status.value
            ? (status.value as 'unfinished' | 'playing' | 'wishlist' | 'completed')
            : undefined,
        },
      },
    })
    if (err) throw new Error(apiMessage(err))
    items.value = (data?.data?.items ?? []) as AdminGame[]
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '加载失败'
  } finally {
    loading.value = false
  }
}

async function loadTags() {
  const { data } = await api.GET('/api/v1/games/tags')
  tags.value = (data?.data?.items ?? []) as GameTag[]
}

async function remove(item: AdminGame) {
  if (!item.id || !window.confirm(`确认删除游戏「${item.name}」？相册图片会保留。`)) return
  const { error: err } = await api.DELETE('/api/v1/admin/games/{game_id}', {
    params: { path: { game_id: item.id } },
  })
  if (err) {
    error.value = apiMessage(err)
    return
  }
  await Promise.all([load(), loadTags()])
}

function playtimeText(hours?: number | null) {
  if (!hours) return '未记录'
  return `${Number.isInteger(hours) ? hours : Number(hours.toFixed(1))} 小时`
}

watch([tag, status], load)

onMounted(async () => {
  await Promise.all([load(), loadTags()])
})
</script>

<template>
  <section>
    <div class="page-bar">
      <div>
        <h1>
          游戏
          <Tip text="按封存时间倒序排列；缺封面/横幅时自动抓取并归档进「游戏封面卷」或指定卷。" />
        </h1>
      </div>
      <RouterLink class="btn primary" to="/games/new">新增游戏</RouterLink>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>

    <div class="panel" style="margin-bottom: 16px">
      <div class="field-row">
        <div class="field">
          <label>按标签筛选</label>
          <select v-model="tag">
            <option value="">全部标签</option>
            <option v-for="item in tags" :key="item.tag" :value="item.tag">
              {{ item.tag }}（{{ item.count }}）
            </option>
          </select>
        </div>
        <div class="field">
          <label>游戏状态</label>
          <select v-model="status">
            <option value="">全部</option>
            <option value="playing">游戏中</option>
            <option value="wishlist">想玩</option>
            <option value="completed">已通关</option>
            <option value="unfinished">弃坑</option>
          </select>
        </div>
      </div>
    </div>

    <div class="panel">
      <p v-if="loading" class="muted">加载中…</p>
      <p v-else-if="items.length === 0" class="muted">这个筛选下还没有游戏。</p>
      <table v-else class="data-table">
        <thead>
          <tr>
            <th>封面</th>
            <th>名称</th>
            <th>评分</th>
            <th>时长</th>
            <th>标签</th>
            <th>状态</th>
            <th>启程 / 封存</th>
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
                style="width: 42px; height: 56px; object-fit: cover; border-radius: 6px"
              />
              <span v-else class="muted">缺图</span>
            </td>
            <td>
              {{ item.name }}
              <span v-if="item.status === 'playing'" class="badge playing">游戏中</span>
              <span v-else-if="item.status === 'wishlist'" class="badge wishlist">想玩</span>
              <span v-else-if="item.completed" class="badge">已通关</span>
            </td>
            <td>{{ item.score }}</td>
            <td class="muted">{{ playtimeText(item.playtime_hours) }}</td>
            <td class="muted">{{ (item.tags ?? []).join(' / ') || '—' }}</td>
            <td class="muted">{{ item.status_label ?? '—' }}</td>
            <td class="muted">
              {{ item.started_at?.slice(0, 10) ?? '未启程' }} /
              {{ item.sealed_at?.slice(0, 10) ?? '未封存' }}
            </td>
            <td class="muted">
              {{ item.created_at?.slice(0, 10) }} / {{ item.updated_at?.slice(0, 10) }}
            </td>
            <td>
              <RouterLink class="btn" :to="`/games/${item.id}/edit`">编辑</RouterLink>
              <button class="btn danger" type="button" @click="remove(item)">删除</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.badge {
  display: inline-block;
  margin-left: 8px;
  padding: 1px 7px;
  border-radius: 4px;
  background: rgba(63, 155, 133, 0.18);
  color: var(--brand-strong);
  font-size: 11px;
}

.badge.playing {
  background: rgba(217, 138, 40, 0.18);
  color: #a2621a;
}

.badge.wishlist {
  background: rgba(124, 92, 255, 0.16);
  color: #5b45c9;
}
</style>
