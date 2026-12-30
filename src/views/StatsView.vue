<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'
import VisitChart from '@/components/VisitChart.vue'

type VisitStats = components['schemas']['VisitStats']
type VisitDetailList = components['schemas']['VisitDetailList']

const DEVICE_OPTIONS = [
  { value: '', label: '全部设备' },
  { value: 'Desktop', label: '桌面端' },
  { value: 'Mobile', label: '移动端' },
  { value: 'Tablet', label: '平板' },
  { value: 'Bot', label: '爬虫' },
  { value: 'Other', label: '其他' },
]

const stats = ref<VisitStats | null>(null)
const records = ref<VisitDetailList | null>(null)
const loading = ref(false)
const recordsLoading = ref(false)
const error = ref('')
const recordsError = ref('')
const filters = ref({ date: dayString(0), ip: '', device: '', region: '' })
const page = ref(1)
const pageSize = 20

function dayString(offsetDays: number): string {
  const now = new Date()
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offsetDays)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const dateOptions = computed(() =>
  Array.from({ length: 7 }, (_, index) => {
    const value = dayString(index)
    return { value, label: index === 0 ? `${value}（今天）` : value }
  }),
)

const hourlyPoints = computed(() =>
  (stats.value?.hourly ?? []).map((point) => ({
    label: String(point.hour ?? 0),
    pv: point.pv ?? 0,
    uv: point.uv ?? 0,
  })),
)

const monthlyPoints = computed(() =>
  (stats.value?.monthly ?? []).map((point) => ({
    label: String(Number((point.date ?? '').slice(-2))),
    pv: point.pv ?? 0,
    uv: point.uv ?? 0,
  })),
)

const pageMax = computed(() =>
  Math.max(1, ...(stats.value?.pages ?? []).map((item) => item.pv ?? 0)),
)

const regionMax = computed(() =>
  Math.max(1, ...(stats.value?.regions ?? []).map((item) => item.pv ?? 0)),
)

const totalPages = computed(() =>
  Math.max(1, Math.ceil((records.value?.total ?? 0) / pageSize)),
)

function barWidth(value: number, max: number): string {
  return `${Math.max(2, Math.round((value / max) * 100))}%`
}

function formatTime(value?: string | null): string {
  if (!value) return '--'
  return value.replace('T', ' ').slice(0, 19)
}

async function loadStats() {
  loading.value = true
  error.value = ''
  try {
    const { data, error: failure } = await api.GET('/api/v1/admin/stats/visits', {
      params: { query: { range: 'today' } },
    })
    if (failure) throw new Error(apiMessage(failure))
    stats.value = (data?.data ?? null) as VisitStats | null
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '加载访问统计失败'
  } finally {
    loading.value = false
  }
}

async function loadRecords() {
  recordsLoading.value = true
  recordsError.value = ''
  try {
    const { data, error: failure } = await api.GET(
      '/api/v1/admin/stats/visits/records',
      {
        params: {
          query: {
            date: filters.value.date || undefined,
            ip: filters.value.ip.trim() || undefined,
            device: filters.value.device || undefined,
            region: filters.value.region.trim() || undefined,
            page: page.value,
            page_size: pageSize,
          },
        },
      },
    )
    if (failure) throw new Error(apiMessage(failure))
    records.value = (data?.data ?? null) as VisitDetailList | null
  } catch (cause) {
    recordsError.value = cause instanceof Error ? cause.message : '加载访问明细失败'
  } finally {
    recordsLoading.value = false
  }
}

function search() {
  page.value = 1
  void loadRecords()
}

function resetFilters() {
  filters.value = { date: dayString(0), ip: '', device: '', region: '' }
  page.value = 1
  void loadRecords()
}

function refresh() {
  void Promise.all([loadStats(), loadRecords()])
}

function goPage(next: number) {
  if (next < 1 || next > totalPages.value) return
  page.value = next
  void loadRecords()
}

onMounted(refresh)
</script>

<template>
  <section class="stats">
    <div class="page-bar">
      <div>
        <h1>数据</h1>
      </div>
      <button class="btn" type="button" :disabled="loading || recordsLoading" @click="refresh">
        {{ loading || recordsLoading ? '刷新中…' : '刷新数据' }}
      </button>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>

    <div class="overview">
      <div class="metric">
        <span>今日 PV</span>
        <strong>{{ stats?.overview?.pv ?? '--' }}</strong>
      </div>
      <div class="metric">
        <span>今日访客（UV）</span>
        <strong>{{ stats?.overview?.uv ?? '--' }}</strong>
      </div>
      <div class="metric">
        <span>今日独立 IP</span>
        <strong>{{ stats?.overview?.ip_uv ?? '--' }}</strong>
      </div>
      <div class="metric">
        <span>当前在线</span>
        <strong>{{ stats?.overview?.online ?? '--' }}</strong>
      </div>
      <div class="metric">
        <span>今日最多同时在线</span>
        <strong>{{ stats?.overview?.peak_online ?? '--' }}</strong>
      </div>
    </div>

    <div class="chart-grid">
      <article class="panel">
        <header class="panel-head">
          <h2>本日分时访问</h2>
          <span class="muted">{{ stats?.date ?? '' }}</span>
        </header>
        <VisitChart :points="hourlyPoints" :height="220" />
      </article>

      <article class="panel">
        <header class="panel-head">
          <h2>本月按日访问</h2>
          <span class="muted">每日 00:05 自动落库</span>
        </header>
        <VisitChart :points="monthlyPoints" :height="220" />
      </article>

      <article class="panel">
        <header class="panel-head">
          <h2>今日页面排行</h2>
          <span class="muted">Top 10</span>
        </header>
        <div v-if="(stats?.pages ?? []).length === 0" class="empty">今日暂无访问数据</div>
        <ul v-else class="rank-list">
          <li v-for="(item, index) in stats?.pages ?? []" :key="item.path">
            <span class="rank-index">{{ index + 1 }}</span>
            <span class="rank-name" :title="item.path ?? ''">{{ item.path }}</span>
            <span class="rank-bar">
              <i :style="{ width: barWidth(item.pv ?? 0, pageMax) }" />
            </span>
            <span class="rank-value">{{ item.pv }}</span>
          </li>
        </ul>
      </article>

      <article class="panel">
        <header class="panel-head">
          <h2>今日访问地区分布</h2>
          <span class="muted">PV / UV</span>
        </header>
        <div v-if="(stats?.regions ?? []).length === 0" class="empty">今日暂无访问数据</div>
        <ul v-else class="rank-list">
          <li v-for="item in stats?.regions ?? []" :key="item.region">
            <span class="rank-name region">{{ item.region }}</span>
            <span class="rank-bar">
              <i :style="{ width: barWidth(item.pv ?? 0, regionMax) }" />
            </span>
            <span class="rank-value">{{ item.pv }} / {{ item.uv }}</span>
          </li>
        </ul>
      </article>
    </div>

    <article class="panel">
      <header class="panel-head">
        <h2>近 7 日访问明细</h2>
        <span class="muted">按时间、IP、设备、地区筛选</span>
      </header>

      <form class="filters" @submit.prevent="search">
        <label>
          <span>日期</span>
          <select v-model="filters.date">
            <option v-for="option in dateOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </label>
        <label>
          <span>IP</span>
          <input v-model="filters.ip" type="text" placeholder="模糊匹配 IP 或指纹" />
        </label>
        <label>
          <span>设备</span>
          <select v-model="filters.device">
            <option v-for="option in DEVICE_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </label>
        <label>
          <span>地区</span>
          <input v-model="filters.region" type="text" placeholder="如：本地" />
        </label>
        <div class="filter-actions">
          <button class="btn primary" type="submit">查询</button>
          <button class="btn" type="button" @click="resetFilters">重置</button>
        </div>
      </form>

      <p v-if="recordsError" class="error-text">{{ recordsError }}</p>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>IP</th>
              <th>地区</th>
              <th>设备</th>
              <th>浏览器</th>
              <th>系统</th>
              <th>访问次数</th>
              <th>最近页面</th>
              <th>最近访问</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="(records?.items ?? []).length === 0">
              <td colspan="8" class="empty-cell">
                {{ recordsLoading ? '加载中…' : '暂无匹配的访问明细' }}
              </td>
            </tr>
            <tr v-for="item in records?.items ?? []" :key="item.ip_hash">
              <td class="mono">{{ item.ip }}</td>
              <td>{{ item.region }}</td>
              <td>{{ item.device }}</td>
              <td>{{ item.browser }}</td>
              <td>{{ item.os }}</td>
              <td>{{ item.pv }}</td>
              <td class="path-cell" :title="item.last_path ?? ''">{{ item.last_path || '--' }}</td>
              <td>{{ formatTime(item.last_at) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="pager">
        <span class="muted">共 {{ records?.total ?? 0 }} 条</span>
        <div class="pager-buttons">
          <button
            class="btn"
            type="button"
            :disabled="page <= 1 || recordsLoading"
            @click="goPage(page - 1)"
          >
            上一页
          </button>
          <span class="muted">{{ page }} / {{ totalPages }}</span>
          <button
            class="btn"
            type="button"
            :disabled="page >= totalPages || recordsLoading"
            @click="goPage(page + 1)"
          >
            下一页
          </button>
        </div>
      </div>
    </article>
  </section>
</template>

<style scoped>
.stats {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.overview {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
}

.metric {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: #ffffff;
}

.metric span {
  color: var(--muted);
  font-size: 12px;
}

.metric strong {
  font-size: 24px;
  line-height: 1.2;
}

.chart-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(420px, 1fr));
  gap: 12px;
}

.panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: #ffffff;
}

.panel-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.panel-head h2 {
  margin: 0;
  font-size: 15px;
}

.empty {
  color: var(--muted);
  font-size: 13px;
  padding: 18px 0;
  text-align: center;
}

.rank-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.rank-list li {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}

.rank-index {
  width: 18px;
  color: var(--muted);
  font-size: 12px;
  text-align: right;
}

.rank-name {
  flex: 0 0 38%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank-name.region {
  flex: 0 0 22%;
}

.rank-bar {
  flex: 1;
  height: 8px;
  border-radius: 999px;
  background: var(--border);
  overflow: hidden;
}

.rank-bar i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--brand), var(--brand-strong));
}

.rank-value {
  flex: 0 0 64px;
  text-align: right;
  color: var(--muted-strong);
  font-variant-numeric: tabular-nums;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: flex-end;
}

.filters label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: var(--muted);
}

.filters input,
.filters select {
  height: 34px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--border-strong);
  background: #ffffff;
  color: inherit;
  font-size: 13px;
  min-width: 140px;
}

.filter-actions {
  display: flex;
  gap: 8px;
}

.table-wrap {
  overflow-x: auto;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.data-table th,
.data-table td {
  padding: 9px 10px;
  text-align: left;
  border-bottom: 1px solid var(--border);
  white-space: nowrap;
}

.data-table th {
  color: var(--muted);
  font-weight: 500;
  font-size: 12px;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
}

.path-cell {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.empty-cell {
  text-align: center;
  color: var(--muted);
  padding: 24px 0;
}

.pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.pager-buttons {
  display: flex;
  align-items: center;
  gap: 10px;
}

@media (max-width: 780px) {
  .chart-grid {
    grid-template-columns: 1fr;
  }
}
</style>
