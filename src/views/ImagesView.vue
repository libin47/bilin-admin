<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'

type AdminImage = components['schemas']['AdminImage']
type OrphanImage = components['schemas']['OrphanImage']
type ImageCounts = components['schemas']['ImageCounts']
type ImageFilterOptions = components['schemas']['ImageFilterOptions']
type ScanReport = components['schemas']['ScanReport']
type TabKey = 'orphan' | 'unref' | 'all'

type ImageCard = {
  kind: 'orphan' | 'db'
  key: string
  id: number | null
  hash: string
  ext: string
  size: number
  width: number | null
  height: number | null
  url: string
  previewUrl: string
  state: string
  createdAt: string | null
  refs: components['schemas']['ImageRefInfo'][]
  volumes: components['schemas']['ImageVolume'][]
}

const PAGE_SIZE = 24

const tabs: { key: TabKey; label: string }[] = [
  { key: 'orphan', label: '未落库' },
  { key: 'unref', label: '未处理' },
  { key: 'all', label: '所有图片' },
]

const activeTab = ref<TabKey>('unref')
const items = ref<(AdminImage | OrphanImage)[]>([])
const total = ref(0)
const page = ref(1)
const keyword = ref('')
const appliedKeyword = ref('')
const filterOptions = ref<ImageFilterOptions>({ volumes: [], ref_types: [] })
const volumeId = ref<number | null>(null)
const refType = ref('')
const refKeyword = ref('')
const appliedVolumeId = ref<number | null>(null)
const appliedRefType = ref('')
const appliedRefKeyword = ref('')
const counts = ref<ImageCounts>({ all: 0, unref: 0, orphan: 0 })

const loading = ref(false)
const listError = ref('')
const actionError = ref('')
const scanning = ref(false)
const scanSummary = ref('')
const busyKey = ref('')
const rejectedKey = ref('')
const previewCard = ref<ImageCard | null>(null)
const toast = ref('')
let toastTimer: number | undefined

const totalPages = computed(() =>
  Math.max(1, Math.ceil(total.value / PAGE_SIZE)),
)

const supportsRelationFilters = computed(() => activeTab.value === 'all')

const hasFilterInput = computed(() =>
  Boolean(
    keyword.value ||
      appliedKeyword.value ||
      volumeId.value !== null ||
      appliedVolumeId.value !== null ||
      refType.value ||
      appliedRefType.value ||
      refKeyword.value ||
      appliedRefKeyword.value,
  ),
)

const filterSummary = computed(() => {
  const parts: string[] = []
  if (appliedKeyword.value) parts.push(`hash：${appliedKeyword.value}`)
  if (appliedVolumeId.value !== null) {
    const volume = (filterOptions.value.volumes ?? []).find(
      (item) => item.id === appliedVolumeId.value,
    )
    parts.push(
      `卷：${volume ? `${volume.album_name} / ${volume.name}` : `#${appliedVolumeId.value}`}`,
    )
  }
  if (appliedRefType.value) {
    const type = (filterOptions.value.ref_types ?? []).find(
      (item) => item.value === appliedRefType.value,
    )
    parts.push(`引用类型：${type?.label ?? appliedRefType.value}`)
  }
  if (appliedRefKeyword.value) parts.push(`引用名称：${appliedRefKeyword.value}`)
  return parts
})

const cards = computed<ImageCard[]>(() => {
  if (activeTab.value === 'orphan') {
    return (items.value as OrphanImage[]).map((item) => ({
      kind: 'orphan',
      key: `orphan-${item.hash ?? ''}`,
      id: null,
      hash: item.hash ?? '',
      ext: item.ext ?? '',
      size: item.size ?? 0,
      width: null,
      height: null,
      url: item.url ?? '',
      previewUrl: item.url ?? '',
      state: 'orphan',
      createdAt: null,
      refs: [],
      volumes: [],
    }))
  }
  return (items.value as AdminImage[]).map((item) => ({
    kind: 'db',
    key: `db-${item.id ?? 0}`,
    id: item.id ?? null,
    hash: item.hash ?? '',
    ext: item.ext ?? '',
    size: item.size ?? 0,
    width: item.width ?? null,
    height: item.height ?? null,
    url: item.url ?? '',
    previewUrl: item.thumb400 ?? item.thumb200 ?? item.url ?? '',
    state: item.state ?? 'active',
    createdAt: item.created_at ?? null,
    refs: item.refs ?? [],
    volumes: item.volumes ?? [],
  }))
})

const emptyText = computed(() => {
  if (filterSummary.value.length > 0) return '没有符合搜索或筛选条件的图片。'
  if (activeTab.value === 'orphan') return '没有发现未落库的孤儿文件。'
  if (activeTab.value === 'unref') return '没有待处理的未引用图片。'
  return '图床还没有任何图片。'
})

function notify(message: string) {
  toast.value = message
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toast.value = ''
  }, 2600)
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

function formatDate(value: string | null): string {
  if (!value) return '--'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('zh-CN', { hour12: false })
}

function shortHash(hash: string): string {
  if (hash.length <= 14) return hash
  return `${hash.slice(0, 10)}…${hash.slice(-4)}`
}

function stateLabel(state: string): string {
  if (state === 'ignored') return '已保留'
  if (state === 'orphan') return '未落库'
  return '正常'
}

async function loadList() {
  loading.value = true
  listError.value = ''
  try {
    const query: {
      tab: TabKey
      page: number
      page_size: number
      q?: string
      volume_id?: number
      ref_type?: string
      ref_q?: string
    } = {
      tab: activeTab.value,
      page: page.value,
      page_size: PAGE_SIZE,
    }
    if (appliedKeyword.value) query.q = appliedKeyword.value
    if (activeTab.value === 'all') {
      if (appliedVolumeId.value !== null) query.volume_id = appliedVolumeId.value
      if (appliedRefType.value) query.ref_type = appliedRefType.value
      if (appliedRefKeyword.value) query.ref_q = appliedRefKeyword.value
    }
    const { data, error } = await api.GET('/api/v1/admin/images', {
      params: { query },
    })
    if (error) throw new Error(apiMessage(error))
    items.value = (data?.data?.items ?? []) as (AdminImage | OrphanImage)[]
    total.value = data?.data?.total ?? 0
  } catch (cause) {
    items.value = []
    total.value = 0
    listError.value = cause instanceof Error ? cause.message : '加载图床失败'
  } finally {
    loading.value = false
  }
}

async function loadCounts() {
  try {
    const { data, error } = await api.GET('/api/v1/admin/images/counts')
    if (error) return
    counts.value = data?.data ?? { all: 0, unref: 0, orphan: 0 }
  } catch {
    // 数量角标失败不影响列表使用
  }
}

async function loadFilters() {
  try {
    const { data, error } = await api.GET('/api/v1/admin/images/filters')
    if (error) return
    filterOptions.value = {
      volumes: data?.data?.volumes ?? [],
      ref_types: data?.data?.ref_types ?? [],
    }
  } catch {
    // 筛选选项失败不影响列表使用
  }
}

async function refreshAll() {
  rejectedKey.value = ''
  await Promise.all([loadList(), loadCounts()])
}

function switchTab(key: TabKey) {
  if (activeTab.value === key) return
  activeTab.value = key
  page.value = 1
  actionError.value = ''
  rejectedKey.value = ''
  if (key !== 'all') {
    volumeId.value = null
    refType.value = ''
    refKeyword.value = ''
    appliedVolumeId.value = null
    appliedRefType.value = ''
    appliedRefKeyword.value = ''
  }
  void loadList()
}

function search() {
  appliedKeyword.value = keyword.value.trim()
  if (activeTab.value === 'all') {
    appliedVolumeId.value = volumeId.value
    appliedRefType.value = refType.value
    appliedRefKeyword.value = refKeyword.value.trim()
  } else {
    appliedVolumeId.value = null
    appliedRefType.value = ''
    appliedRefKeyword.value = ''
  }
  page.value = 1
  actionError.value = ''
  rejectedKey.value = ''
  void loadList()
}

function clearSearch() {
  keyword.value = ''
  appliedKeyword.value = ''
  volumeId.value = null
  refType.value = ''
  refKeyword.value = ''
  appliedVolumeId.value = null
  appliedRefType.value = ''
  appliedRefKeyword.value = ''
  page.value = 1
  actionError.value = ''
  rejectedKey.value = ''
  void loadList()
}

function goPage(next: number) {
  if (next < 1 || next > totalPages.value || next === page.value) return
  page.value = next
  actionError.value = ''
  rejectedKey.value = ''
  void loadList()
}

async function scan() {
  if (scanning.value) return
  scanning.value = true
  actionError.value = ''
  try {
    const { data, error } = await api.POST('/api/v1/admin/images/scan')
    if (error) throw new Error(apiMessage(error))
    const report = data?.data as ScanReport | undefined
    if (report) {
      const orphanCount = report.orphans?.length ?? 0
      const missingCount = report.missing_files?.length ?? 0
      scanSummary.value = `最近扫描：数据库 ${report.db_total ?? 0} 张 · 磁盘 ${report.disk_total ?? 0} 张 · 孤儿 ${orphanCount} 个 · 缺失文件 ${missingCount} 个${report.job_status ? ` · 任务 ${report.job_status}` : ''}`
      notify(`扫描完成：发现 ${orphanCount} 个孤儿文件，${missingCount} 个缺失文件`)
    }
    await refreshAll()
  } catch (cause) {
    actionError.value = cause instanceof Error ? cause.message : '扫描失败'
  } finally {
    scanning.value = false
  }
}

function openPreview(card: ImageCard) {
  previewCard.value = card
}

function closePreview() {
  previewCard.value = null
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') closePreview()
}

function legacyCopy(text: string): boolean {
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  document.body.removeChild(textarea)
  return ok
}

async function copyUrl(url: string) {
  if (!url) return
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url)
      notify('已复制原图地址')
      return
    }
  } catch {
    // 尝试旧式复制
  }
  if (legacyCopy(url)) {
    notify('已复制原图地址')
  } else {
    actionError.value = `复制失败，请手动复制：${url}`
  }
}

async function markKeep(card: ImageCard) {
  if (busyKey.value) return
  busyKey.value = card.key
  actionError.value = ''
  try {
    if (card.kind === 'orphan') {
      const { error } = await api.POST('/api/v1/admin/images/mark', {
        body: { hashes: [card.hash] },
      })
      if (error) throw new Error(apiMessage(error))
    } else {
      if (card.id === null) return
      const { error } = await api.POST('/api/v1/admin/images/{image_id}/keep', {
        params: { path: { image_id: card.id } },
      })
      if (error) throw new Error(apiMessage(error))
    }
    notify('已标记保留（不处理），并归档至「图床其他卷」')
    await refreshAll()
  } catch (cause) {
    actionError.value = cause instanceof Error ? cause.message : '标记失败'
  } finally {
    busyKey.value = ''
  }
}

async function unmarkKeep(card: ImageCard) {
  if (busyKey.value || card.id === null) return
  busyKey.value = card.key
  actionError.value = ''
  try {
    const { error } = await api.DELETE('/api/v1/admin/images/{image_id}/keep', {
      params: { path: { image_id: card.id } },
    })
    if (error) throw new Error(apiMessage(error))
    notify('已取消保留，图片已恢复为未处理状态')
    await refreshAll()
  } catch (cause) {
    actionError.value = cause instanceof Error ? cause.message : '取消保留失败'
  } finally {
    busyKey.value = ''
  }
}

async function deleteDbImage(card: ImageCard) {
  if (busyKey.value || card.id === null) return
  const confirmed = window.confirm(
    `确认删除图片 ${shortHash(card.hash)}？\n原图与缩略图会一并删除，且不可恢复。`,
  )
  if (!confirmed) return
  busyKey.value = card.key
  actionError.value = ''
  rejectedKey.value = ''
  try {
    const { error } = await api.DELETE('/api/v1/admin/images/{image_id}', {
      params: { path: { image_id: card.id } },
    })
    if (error) {
      rejectedKey.value = card.key
      actionError.value = `删除被拒绝：${apiMessage(error)}`
      return
    }
    notify('图片及其磁盘文件已删除')
    if (cards.value.length === 1 && page.value > 1) page.value -= 1
    await refreshAll()
  } catch (cause) {
    actionError.value = cause instanceof Error ? cause.message : '删除图片失败'
  } finally {
    busyKey.value = ''
  }
}

async function deleteOrphanFile(card: ImageCard) {
  if (busyKey.value) return
  const confirmed = window.confirm(
    `确认删除孤儿文件 ${shortHash(card.hash)}？\n磁盘上的原图与缩略图会被移除，且不可恢复。`,
  )
  if (!confirmed) return
  busyKey.value = card.key
  actionError.value = ''
  rejectedKey.value = ''
  try {
    const { error } = await api.DELETE('/api/v1/admin/images/orphan/{digest}', {
      params: { path: { digest: card.hash } },
    })
    if (error) throw new Error(apiMessage(error))
    notify('孤儿文件已删除')
    if (cards.value.length === 1 && page.value > 1) page.value -= 1
    await refreshAll()
  } catch (cause) {
    actionError.value = cause instanceof Error ? cause.message : '删除孤儿文件失败'
  } finally {
    busyKey.value = ''
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
  void loadFilters()
  void refreshAll()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
  window.clearTimeout(toastTimer)
})
</script>

<template>
  <section class="images-page">
    <div class="page-bar">
      <div>
        <h1>图床</h1>
      </div>
      <div class="bar-actions">
        <button class="btn primary" type="button" :disabled="scanning" @click="scan">
          {{ scanning ? '扫描中…' : '扫描图床' }}
        </button>
        <button class="btn" type="button" :disabled="loading" @click="refreshAll">
          {{ loading ? '刷新中…' : '刷新' }}
        </button>
      </div>
    </div>

    <div v-if="toast" class="toast" role="status">{{ toast }}</div>

    <div class="tabs" role="tablist">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        class="tab"
        :class="{ active: activeTab === tab.key }"
        type="button"
        role="tab"
        :aria-selected="activeTab === tab.key"
        @click="switchTab(tab.key)"
      >
        {{ tab.label }}
        <span class="count-badge">{{ counts[tab.key] ?? 0 }}</span>
      </button>
    </div>

    <form class="toolbar" @submit.prevent="search">
      <input
        v-model="keyword"
        type="search"
        placeholder="按图片 hash 搜索"
        maxlength="128"
        aria-label="搜索图片 hash"
      />
      <template v-if="supportsRelationFilters">
        <select v-model="volumeId" aria-label="按卷筛选" @change="search">
          <option :value="null">全部卷</option>
          <option v-for="volume in filterOptions.volumes" :key="volume.id" :value="volume.id">
            {{ volume.album_name }} / {{ volume.name }}{{ volume.is_system ? '（系统）' : '' }}
          </option>
        </select>
        <select v-model="refType" aria-label="按引用类型筛选" @change="search">
          <option value="">全部引用类型</option>
          <option v-for="item in filterOptions.ref_types" :key="item.value" :value="item.value">
            {{ item.label }}
          </option>
        </select>
        <input
          v-model="refKeyword"
          class="ref-input"
          type="search"
          placeholder="按引用名称搜索"
          maxlength="128"
          aria-label="搜索引用名称"
        />
      </template>
      <button class="btn" type="submit">搜索</button>
      <button v-if="hasFilterInput" class="btn" type="button" @click="clearSearch">
        清空
      </button>
      <span v-if="filterSummary.length > 0" class="search-hint">
        当前筛选：{{ filterSummary.join(' · ') }}
      </span>
      <span v-else-if="!supportsRelationFilters" class="filter-note">
        未处理 / 未落库图片没有卷和引用关系，仅支持按 hash 搜索
      </span>
    </form>

    <p v-if="scanSummary" class="scan-summary">{{ scanSummary }}</p>
    <p v-if="actionError" class="action-error" role="alert">{{ actionError }}</p>

    <div v-if="loading" class="state-block">
      <p class="muted">正在加载图床图片…</p>
    </div>

    <div v-else-if="listError" class="state-block error-block">
      <p class="error-text">{{ listError }}</p>
      <button class="btn" type="button" @click="loadList">重试</button>
    </div>

    <div v-else-if="cards.length === 0" class="state-block">
      <p class="muted">{{ emptyText }}</p>
      <button v-if="activeTab !== 'all'" class="btn" type="button" @click="switchTab('all')">
        查看所有图片
      </button>
    </div>

    <template v-else>
      <div class="grid">
        <article
          v-for="card in cards"
          :key="card.key"
          class="card"
          :class="{ rejected: rejectedKey === card.key }"
        >
          <button
            class="thumb"
            type="button"
            :title="`查看大图 ${card.hash}`"
            @click="openPreview(card)"
          >
            <img :src="card.previewUrl || card.url" :alt="card.hash" loading="lazy" />
            <span class="thumb-state" :class="`state-${card.state}`">
              {{ stateLabel(card.state) }}
            </span>
          </button>

          <div class="card-body">
            <div class="hash-line" :title="card.hash">
              <span class="hash">{{ shortHash(card.hash) }}</span>
              <span class="ext">{{ card.ext.toUpperCase() || 'IMG' }}</span>
            </div>
            <div class="meta">
              <span v-if="card.width && card.height">{{ card.width }}×{{ card.height }}</span>
              <span>{{ formatSize(card.size) }}</span>
              <span>{{ formatDate(card.createdAt) }}</span>
            </div>

            <div v-if="card.kind === 'db'" class="refs">
              <template v-if="card.refs.length > 0">
                <span class="refs-label">引用：</span>
                <template v-for="(ref, index) in card.refs" :key="`${ref.ref_type}-${ref.ref_id}-${index}`">
                  <RouterLink
                    v-if="ref.target"
                    class="ref-chip link"
                    :to="ref.target"
                    :title="`前往${ref.label}：${ref.name}`"
                  >
                    {{ ref.label }} · {{ ref.name }}
                  </RouterLink>
                  <span v-else class="ref-chip">
                    {{ ref.label }} · {{ ref.name ?? `#${ref.ref_id}` }}
                  </span>
                </template>
              </template>
              <template v-if="card.volumes.length > 0">
                <span class="refs-label">卷：</span>
                <span v-for="volume in card.volumes" :key="volume.id" class="ref-chip volume">
                  {{ volume.name }}
                </span>
              </template>
              <span v-if="card.refs.length === 0 && card.volumes.length === 0" class="muted">
                未被引用
              </span>
            </div>
            <div v-else class="refs">
              <span class="muted">磁盘存在但未登记进图床数据库</span>
            </div>

            <div
              v-if="rejectedKey === card.key && card.refs.length + card.volumes.length > 0"
              class="refs-alert"
            >
              该图片仍被引用，无法删除。请先移除以下引用：
              <ul>
                <li v-for="(ref, index) in card.refs" :key="`r-${index}`">
                  {{ ref.label }}：{{ ref.name }}（#{{ ref.ref_id }}）
                </li>
                <li v-for="volume in card.volumes" :key="`v-${volume.id}`">
                  卷：{{ volume.name }}
                </li>
              </ul>
            </div>

            <div class="actions">
              <button class="btn small" type="button" @click="copyUrl(card.url)">
                复制 URL
              </button>
              <button class="btn small" type="button" @click="openPreview(card)">
                大图
              </button>

              <template v-if="card.kind === 'orphan'">
                <button
                  class="btn small"
                  type="button"
                  :disabled="busyKey === card.key"
                  @click="markKeep(card)"
                >
                  保留（不处理）
                </button>
                <button
                  class="btn small danger"
                  type="button"
                  :disabled="busyKey === card.key"
                  @click="deleteOrphanFile(card)"
                >
                  删除孤儿
                </button>
              </template>
              <template v-else>
                <button
                  v-if="card.state === 'ignored'"
                  class="btn small"
                  type="button"
                  :disabled="busyKey === card.key"
                  @click="unmarkKeep(card)"
                >
                  取消处理
                </button>
                <button
                  v-else-if="card.refs.length === 0 && card.volumes.length === 0"
                  class="btn small"
                  type="button"
                  :disabled="busyKey === card.key"
                  @click="markKeep(card)"
                >
                  保留（不处理）
                </button>
                <button
                  class="btn small danger"
                  type="button"
                  :disabled="busyKey === card.key"
                  @click="deleteDbImage(card)"
                >
                  删除
                </button>
              </template>
            </div>
          </div>
        </article>
      </div>

      <div class="pager">
        <button class="btn" type="button" :disabled="page <= 1 || loading" @click="goPage(page - 1)">
          上一页
        </button>
        <span class="page-info">第 {{ page }} / {{ totalPages }} 页 · 共 {{ total }} 张</span>
        <button
          class="btn"
          type="button"
          :disabled="page >= totalPages || loading"
          @click="goPage(page + 1)"
        >
          下一页
        </button>
      </div>
    </template>

    <div v-if="previewCard" class="viewer" role="dialog" aria-modal="true" @click.self="closePreview">
      <div class="viewer-panel">
        <div class="viewer-head">
          <div class="viewer-title">
            <strong>{{ shortHash(previewCard.hash) }}</strong>
            <span class="muted">
              {{ previewCard.width && previewCard.height ? `${previewCard.width}×${previewCard.height} · ` : '' }}
              {{ formatSize(previewCard.size) }}
            </span>
          </div>
          <button class="btn small" type="button" @click="closePreview">关闭</button>
        </div>
        <div class="viewer-stage">
          <img :src="previewCard.url || previewCard.previewUrl" :alt="previewCard.hash" />
        </div>
        <div class="viewer-foot">
          <span class="viewer-url">{{ previewCard.url }}</span>
          <button class="btn small primary" type="button" @click="copyUrl(previewCard.url)">
            复制原图 URL
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.images-page {
  position: relative;
  min-width: 0;
}

.bar-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.toast {
  position: fixed;
  top: 18px;
  right: 20px;
  z-index: 60;
  padding: 10px 16px;
  border-radius: 10px;
  background: var(--brand-strong);
  color: #fff;
  font-size: 13px;
  box-shadow: 0 12px 32px rgba(16, 33, 28, 0.45);
}

.tabs {
  display: flex;
  gap: 6px;
  padding: 6px;
  margin-bottom: 12px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: #ffffff;
  overflow-x: auto;
}

.tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex: none;
  padding: 8px 12px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--muted);
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
}

.tab:hover {
  color: var(--text);
  background: var(--brand-softer);
}

.tab.active {
  background: rgba(63, 155, 133, 0.18);
  color: var(--brand-strong);
  font-weight: 600;
}

.count-badge {
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--border-strong);
  color: var(--muted-strong);
  font-size: 11px;
  display: inline-grid;
  place-items: center;
}

.tab.active .count-badge {
  background: rgba(63, 155, 133, 0.35);
  color: #fff;
}

.toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}

.toolbar input {
  flex: 1;
  min-width: 160px;
  max-width: 340px;
  height: 36px;
  padding: 0 11px;
  border-radius: 8px;
  border: 1px solid var(--border-strong);
  background: #ffffff;
  color: var(--text);
  font-size: 13px;
  font-family: inherit;
  outline: none;
}

.toolbar input:focus {
  border-color: var(--accent);
}

.toolbar .ref-input {
  flex: 0 1 200px;
  min-width: 140px;
  max-width: 220px;
}

.toolbar select {
  height: 36px;
  max-width: 260px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--border-strong);
  background: #ffffff;
  color: var(--text);
  font-size: 13px;
  font-family: inherit;
  outline: none;
}

.toolbar select:focus {
  border-color: var(--accent);
}

.search-hint {
  color: var(--muted);
  font-size: 12px;
  word-break: break-all;
}

.filter-note {
  color: var(--muted);
  font-size: 12px;
}

.scan-summary {
  margin: 0 0 10px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid rgba(63, 155, 133, 0.25);
  background: rgba(63, 155, 133, 0.08);
  color: var(--brand-strong);
  font-size: 12px;
  line-height: 1.6;
}

.action-error {
  margin: 0 0 10px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid rgba(192, 57, 43, 0.32);
  background: rgba(192, 57, 43, 0.08);
  color: var(--danger);
  font-size: 13px;
  line-height: 1.6;
  word-break: break-word;
}

.state-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 48px 16px;
  border-radius: 12px;
  border: 1px dashed var(--border-strong);
  background: var(--brand-softer);
  text-align: center;
}

.error-block .error-text {
  margin: 0;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 14px;
}

.card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--panel);
  overflow: hidden;
}

.card.rejected {
  border-color: rgba(192, 57, 43, 0.55);
}

.thumb {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 4 / 3;
  padding: 0;
  border: none;
  background: #ffffff;
  cursor: zoom-in;
  overflow: hidden;
}

.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.thumb-state {
  position: absolute;
  top: 8px;
  left: 8px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  line-height: 18px;
  background: rgba(255, 255, 255, 0.92);
  color: var(--muted-strong);
  border: 1px solid var(--border-strong);
}

.thumb-state.state-ignored {
  color: var(--warning);
  border-color: rgba(183, 121, 31, 0.45);
}

.thumb-state.state-orphan {
  color: var(--danger);
  border-color: rgba(192, 57, 43, 0.45);
}

.thumb-state.state-active {
  color: var(--brand-strong);
  border-color: var(--brand-border);
}

.card-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  min-width: 0;
}

.hash-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}

.hash {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  color: var(--muted-strong);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ext {
  flex: none;
  font-size: 11px;
  color: var(--muted);
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  padding: 1px 6px;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.5;
}

.refs {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  line-height: 1.6;
  min-width: 0;
}

.refs-label {
  color: var(--muted);
}

.ref-chip {
  display: inline-block;
  max-width: 100%;
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--border);
  color: var(--muted-strong);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ref-chip.link {
  background: rgba(63, 155, 133, 0.16);
  color: var(--brand-strong);
  text-decoration: none;
}

.ref-chip.link:hover {
  background: rgba(63, 155, 133, 0.28);
}

.ref-chip.volume {
  background: rgba(183, 121, 31, 0.12);
  color: var(--warning);
}

.refs-alert {
  padding: 8px;
  border-radius: 8px;
  border: 1px solid rgba(192, 57, 43, 0.3);
  background: rgba(192, 57, 43, 0.07);
  color: var(--danger);
  font-size: 12px;
  line-height: 1.6;
  word-break: break-word;
}

.refs-alert ul {
  margin: 4px 0 0;
  padding-left: 16px;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 2px;
}

.btn.small {
  padding: 5px 9px;
  font-size: 12px;
}

.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 16px;
}

.page-info {
  color: var(--muted);
  font-size: 12px;
}

.viewer {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: 16px;
  background: rgba(5, 7, 11, 0.86);
}

.viewer-panel {
  width: min(960px, 100%);
  max-height: 94vh;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border-radius: 14px;
  border: 1px solid var(--border-strong);
  background: #ffffff;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.55);
  min-width: 0;
}

.viewer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.viewer-title {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  font-size: 13px;
}

.viewer-title .muted {
  word-break: break-word;
}

.viewer-stage {
  flex: 1;
  min-height: 0;
  display: grid;
  place-items: center;
  background: #f2f5f3;
  border-radius: 10px;
  overflow: hidden;
}

.viewer-stage img {
  max-width: 100%;
  max-height: 70vh;
  object-fit: contain;
  display: block;
}

.viewer-foot {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.viewer-url {
  flex: 1;
  min-width: 0;
  color: var(--muted);
  font-size: 11px;
  word-break: break-all;
}

@media (max-width: 780px) {
  .toast {
    left: 12px;
    right: 12px;
    text-align: center;
  }

  .grid {
    grid-template-columns: 1fr;
  }

  .toolbar input {
    max-width: none;
  }

  .viewer {
    padding: 8px;
  }

  .viewer-panel {
    max-height: 96vh;
  }

  .viewer-stage img {
    max-height: 62vh;
  }
}
</style>
