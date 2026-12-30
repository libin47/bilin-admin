<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { NModal } from 'naive-ui'

import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'

type BackupList = components['schemas']['BackupList']
type AsyncJobList = components['schemas']['AsyncJobList']
type AsyncJob = components['schemas']['AsyncJob']
type LegacyImportResult = components['schemas']['LegacyImportResult']
type ImageUrlReplaceResult = components['schemas']['ImageUrlReplaceResult']
type BlogCategory = { id: number; name: string }

const JOB_TYPE_OPTIONS = [
  { value: '', label: '全部类型' },
  { value: 'images.scan', label: '图床扫描' },
  { value: 'games.fetch_covers', label: '游戏封面批量抓取' },
  { value: 'games.fetch_cover', label: '单游戏封面抓取' },
  { value: 'backup.db', label: '数据库备份' },
  { value: 'legacy.notes_import', label: '旧站随笔导入' },
]

const JOB_TYPE_LABELS: Record<string, string> = {
  'images.scan': '图床扫描',
  'games.fetch_covers': '游戏封面批量抓取',
  'games.fetch_cover': '单游戏封面抓取',
  'backup.db': '数据库备份',
  'legacy.notes_import': '旧站随笔导入',
}

const STATUS_OPTIONS = [
  { value: '', label: '全部状态' },
  { value: 'success', label: '成功' },
  { value: 'running', label: '执行中' },
  { value: 'failed', label: '失败' },
]

const STATUS_LABELS: Record<string, string> = {
  success: '成功',
  running: '执行中',
  failed: '失败',
}

const backups = ref<BackupList | null>(null)
const jobs = ref<AsyncJobList | null>(null)
const backupsLoading = ref(false)
const jobsLoading = ref(false)
const backingUp = ref(false)
const error = ref('')
const jobsError = ref('')
const notice = ref('')
const filters = ref({ jobType: '', status: '' })
const page = ref(1)
const pageSize = 15

const categories = ref<BlogCategory[]>([])
const legacyFile = ref<File | null>(null)
const importCategoryId = ref('')
const importCategoryName = ref('旧站随笔')
const importing = ref(false)
const importResult = ref<LegacyImportResult | null>(null)
const importError = ref('')
const importTipOpen = ref(false)

const imageBase = ref('')
const replaceOldBase = ref('')
const replacePreview = ref<ImageUrlReplaceResult | null>(null)
const replaceResult = ref<ImageUrlReplaceResult | null>(null)
const replaceLoading = ref(false)
const replaceError = ref('')

async function loadImageBase() {
  try {
    const { data } = await api.GET('/api/v1/site/config')
    imageBase.value = data?.data?.image?.base_url ?? ''
  } catch {
    imageBase.value = ''
  }
}

async function runReplace(dryRun: boolean) {
  if (replaceLoading.value) return
  const oldBase = replaceOldBase.value.trim()
  if (!oldBase) {
    replaceError.value = '请填写旧图床地址'
    return
  }
  if (!dryRun && !replacePreview.value) return
  replaceLoading.value = true
  replaceError.value = ''
  if (dryRun) {
    replacePreview.value = null
    replaceResult.value = null
  }
  try {
    const { data, error: failure } = await api.POST(
      '/api/v1/admin/system/image-url-replace',
      { body: { old_base: oldBase, dry_run: dryRun } },
    )
    if (failure) throw new Error(apiMessage(failure))
    const result = (data?.data ?? null) as ImageUrlReplaceResult | null
    if (dryRun) {
      replacePreview.value = result
    } else {
      replaceResult.value = result
      replacePreview.value = null
      if (result) {
        notice.value = `图床地址替换完成：更新随笔 ${result.updated_blogs} 篇、游戏 ${result.updated_games} 篇，共 ${result.total_replacements} 处`
      }
    }
  } catch (cause) {
    replaceError.value = cause instanceof Error ? cause.message : '操作失败'
  } finally {
    replaceLoading.value = false
  }
}

function applyReplace() {
  if (!replacePreview.value || replacePreview.value.total_replacements === 0) return
  if (
    !window.confirm(
      `确认将 ${replacePreview.value.blogs_matched} 篇随笔、${replacePreview.value.games_matched} 个游戏中的 ${replacePreview.value.total_replacements} 处旧图床地址替换为当前图床地址？`,
    )
  ) {
    return
  }
  void runReplace(false)
}

async function loadCategories() {
  try {
    const { data } = await api.GET('/api/v1/admin/blog-categories')
    categories.value = (data?.data ?? []) as BlogCategory[]
  } catch {
    categories.value = []
  }
}

function onImportFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  legacyFile.value = input.files?.[0] ?? null
  importResult.value = null
  importError.value = ''
}

async function runImport() {
  if (importing.value) return
  if (!legacyFile.value) {
    importError.value = '请先选择 notes.json 文件'
    return
  }
  if (!importCategoryId.value && !importCategoryName.value.trim()) {
    importError.value = '请填写新建分类的名称'
    return
  }
  importing.value = true
  importError.value = ''
  importResult.value = null
  notice.value = ''
  try {
    const form = new FormData()
    form.append('file', legacyFile.value)
    if (importCategoryId.value) {
      form.append('category_id', importCategoryId.value)
    } else {
      form.append('category_name', importCategoryName.value.trim())
    }
    const base = import.meta.env.VITE_API_BASE_URL ?? ''
    const response = await fetch(`${base}/api/v1/admin/system/import/legacy-notes`, {
      method: 'POST',
      body: form,
      credentials: 'include',
    })
    const payload = await response.json().catch(() => null)
    if (!response.ok) {
      throw new Error(payload?.message || '导入失败')
    }
    importResult.value = (payload?.data?.result ?? null) as LegacyImportResult | null
    if (importResult.value) {
      notice.value = `导入完成：共 ${importResult.value.total} 条，导入 ${importResult.value.imported} 条`
    }
    await refresh()
    void loadCategories()
  } catch (cause) {
    importError.value = cause instanceof Error ? cause.message : '导入失败'
  } finally {
    importing.value = false
  }
}

const totalPages = computed(() =>
  Math.max(1, Math.ceil((jobs.value?.total ?? 0) / pageSize)),
)

function formatTime(value?: string | null): string {
  if (!value) return '--'
  return value.replace('T', ' ').slice(0, 19)
}

function formatSize(bytes?: number): string {
  if (bytes == null) return '--'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

function jobTypeLabel(value?: string): string {
  return (value && JOB_TYPE_LABELS[value]) || value || '--'
}

function jobSummary(job: AsyncJob): string {
  if (job.error) return job.error
  const result = job.result as Record<string, unknown> | null | undefined
  if (result && typeof result === 'object') {
    const backup = result.backup as Record<string, unknown> | undefined
    if (backup && typeof backup.name === 'string') {
      return `生成备份 ${backup.name}`
    }
    if (typeof result.imported === 'number' && typeof result.total === 'number') {
      return `共 ${result.total} 条，导入 ${result.imported} 条，跳过 ${result.skipped ?? 0} 条`
    }
    if (Array.isArray(result.updated)) {
      return `更新 ${result.updated.length} 项`
    }
    if (typeof result.db_total === 'number') {
      return `图库 ${result.db_total} 项，磁盘 ${result.disk_total ?? 0} 项`
    }
  }
  if (job.params) {
    try {
      return JSON.stringify(job.params)
    } catch {
      return '--'
    }
  }
  return '--'
}

async function loadBackups() {
  backupsLoading.value = true
  error.value = ''
  try {
    const { data, error: failure } = await api.GET('/api/v1/admin/system/backups')
    if (failure) throw new Error(apiMessage(failure))
    backups.value = (data?.data ?? null) as BackupList | null
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '加载备份列表失败'
  } finally {
    backupsLoading.value = false
  }
}

async function loadJobs() {
  jobsLoading.value = true
  jobsError.value = ''
  try {
    const { data, error: failure } = await api.GET('/api/v1/admin/system/jobs', {
      params: {
        query: {
          job_type: filters.value.jobType || undefined,
          status: filters.value.status || undefined,
          page: page.value,
          page_size: pageSize,
        },
      },
    })
    if (failure) throw new Error(apiMessage(failure))
    jobs.value = (data?.data ?? null) as AsyncJobList | null
  } catch (cause) {
    jobsError.value = cause instanceof Error ? cause.message : '加载任务记录失败'
  } finally {
    jobsLoading.value = false
  }
}

async function refresh() {
  await Promise.all([loadBackups(), loadJobs()])
}

async function createBackup() {
  if (backingUp.value) return
  backingUp.value = true
  error.value = ''
  notice.value = ''
  try {
    const { data, error: failure } = await api.POST('/api/v1/admin/system/backups')
    if (failure) throw new Error(apiMessage(failure))
    const name = data?.data?.backup?.name
    notice.value = name ? `备份完成：${name}` : '备份完成'
    await refresh()
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '手动备份失败'
  } finally {
    backingUp.value = false
  }
}

function searchJobs() {
  page.value = 1
  void loadJobs()
}

function resetFilters() {
  filters.value = { jobType: '', status: '' }
  page.value = 1
  void loadJobs()
}

function goPage(next: number) {
  if (next < 1 || next > totalPages.value) return
  page.value = next
  void loadJobs()
}

onMounted(() => {
  void loadCategories()
  void loadImageBase()
  void refresh()
})
</script>

<template>
  <section class="system">
    <div class="page-bar">
      <div>
        <h1>
          系统与备份
          <Tip :text="`每日 03:00 自动备份 SQLite 数据库并保留最近 ${backups?.keep ?? 14} 份，同时记录图床扫描、游戏封面抓取等异步任务。`" />
        </h1>
      </div>
      <button class="btn" type="button" :disabled="backupsLoading || jobsLoading" @click="refresh">
        {{ backupsLoading || jobsLoading ? '刷新中…' : '刷新' }}
      </button>
    </div>

    <p v-if="notice" class="notice-text">{{ notice }}</p>
    <p v-if="error" class="error-text">{{ error }}</p>

    <article class="panel">
      <header class="panel-head">
        <div>
          <h2>
            数据库备份
            <Tip text="恢复备份（服务器维护时执行）：flask restore-db <备份文件名> --yes" />
          </h2>
          <span class="muted">共 {{ backups?.total ?? 0 }} 份，自动保留最近 {{ backups?.keep ?? 14 }} 份</span>
        </div>
        <button class="btn primary" type="button" :disabled="backingUp" @click="createBackup">
          {{ backingUp ? '备份中…' : '立即备份' }}
        </button>
      </header>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>文件名</th>
              <th>大小</th>
              <th>生成时间（UTC）</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="(backups?.items ?? []).length === 0">
              <td colspan="3" class="empty-cell">
                {{ backupsLoading ? '加载中…' : '暂无备份，可点击「立即备份」生成第一份' }}
              </td>
            </tr>
            <tr v-for="item in backups?.items ?? []" :key="item.name">
              <td class="mono">{{ item.name }}</td>
              <td>{{ formatSize(item.size) }}</td>
              <td>{{ formatTime(item.created_at) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

    </article>

    <article class="panel">
      <header class="panel-head">
        <div>
          <h2>
            导入旧系统数据
            <button
              type="button"
              class="import-tip-trigger"
              aria-label="导入旧系统数据 JSON 格式说明"
              @click="importTipOpen = true"
            >
              <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8" />
                <path d="M12 10.8v5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" />
                <circle cx="12" cy="7.9" r="1.1" fill="currentColor" />
              </svg>
            </button>
          </h2>
          <span class="muted">
            上传旧站导出的 notes.json，正文图片会自动下载并上传到本地图床，随笔写入目标分类
          </span>
        </div>
      </header>

      <form class="import-form" @submit.prevent="runImport">
        <label>
          <span>JSON 文件</span>
          <input type="file" accept=".json,application/json" @change="onImportFileChange" />
        </label>
        <label>
          <span>目标分类</span>
          <select v-model="importCategoryId">
            <option value="">新建分类</option>
            <option v-for="item in categories" :key="item.id" :value="String(item.id)">
              {{ item.name }}
            </option>
          </select>
        </label>
        <label v-if="!importCategoryId">
          <span>新建分类名称</span>
          <input v-model="importCategoryName" type="text" maxlength="120" placeholder="旧站随笔" />
        </label>
        <div class="filter-actions">
          <button class="btn primary" type="submit" :disabled="importing || !legacyFile">
            {{ importing ? '导入中，请稍候…' : '开始导入' }}
          </button>
        </div>
      </form>

      <p v-if="importing" class="hint">
        正在下载图片并上传图床，图片较多时耗时较长，请勿关闭页面…
      </p>
      <p v-if="importError" class="error-text">{{ importError }}</p>
      <div v-if="importResult" class="import-result">
        <p>
          分类「{{ importResult.category_name }}」：共 {{ importResult.total }} 条，导入
          {{ importResult.imported }} 条，跳过 {{ importResult.skipped }} 条，失败
          {{ importResult.failed }} 条；图片 {{ importResult.images_total }} 张，成功
          {{ importResult.images_uploaded }} 张，失败 {{ importResult.images_failed }} 张。
        </p>
        <ul v-if="(importResult.errors ?? []).length > 0" class="import-errors">
          <li v-for="(item, index) in importResult.errors" :key="index">{{ item }}</li>
        </ul>
      </div>
    </article>

    <NModal
      v-model:show="importTipOpen"
      preset="card"
      title="导入旧系统数据 JSON 格式说明"
      :bordered="false"
      :style="{ width: 'min(560px, calc(100vw - 32px))' }"
    >
      <div class="import-tip-scroll">
        <div class="import-tip">
          <p>
            JSON 顶层支持数组，或 <code>{ "notes": [...] }</code> / <code>{ "data": [...] }</code>。
            每条随笔实际使用的字段：
          </p>
          <ul>
            <li><code>title</code>：标题，缺省「未命名随笔」，最长 200 字</li>
            <li><code>created</code>：创建时间，支持 ISO 字符串、毫秒时间戳或 <code>{ "$date": ... }</code>，缺省当前时间</li>
            <li><code>modified</code>：更新时间，可选，缺省同创建时间</li>
            <li><code>text</code>：Markdown 正文，其中 <code>![alt](url)</code> 图片会下载并上传到本地图床，地址自动改写</li>
            <li><code>weather</code>：天气，最长 32 字</li>
            <li><code>mood</code>：心情，最长 32 字</li>
            <li><code>count.read</code>：阅读数（浏览量），缺省 0</li>
          </ul>
          <p class="import-tip-note">
            其他字段会被忽略；同一目标分类下「标题 + 创建时间」相同的随笔会跳过；文件最大 20MB，导入后为公开可见。
          </p>
          <pre>[
  {
    "title": "标题",
    "created": "2024-05-01T10:00:00+08:00",
    "modified": "2024-05-02T09:00:00+08:00",
    "text": "正文 ![图片](https://旧图床/xxx.jpg)",
    "weather": "晴",
    "mood": "平静",
    "count": { "read": 12 }
  }
]</pre>
        </div>
      </div>
    </NModal>

    <article class="panel">
      <header class="panel-head">
        <div>
          <h2>
            图床地址批量替换
            <Tip text="仅替换随笔正文和游戏评测正文中引用旧图床地址的图片，保留后续路径与扩展名；新地址固定使用当前图床设置。" />
          </h2>
          <span class="muted">
            将随笔和游戏评测正文中的旧图床图片地址替换为当前图床地址，子路径与后缀保持不变
          </span>
        </div>
      </header>

      <p class="replace-current">
        当前新图床地址：<code>{{ imageBase || '未配置' }}</code>
      </p>

      <form class="import-form" @submit.prevent="runReplace(true)">
        <label>
          <span>旧图床地址</span>
          <input
            v-model="replaceOldBase"
            type="text"
            maxlength="500"
            placeholder="https://old.example"
            @input="replacePreview = null"
          />
        </label>
        <div class="filter-actions">
          <button class="btn" type="submit" :disabled="replaceLoading">
            {{ replaceLoading ? '处理中…' : '预览影响' }}
          </button>
          <button
            class="btn primary"
            type="button"
            :disabled="replaceLoading || !replacePreview || replacePreview.total_replacements === 0"
            @click="applyReplace"
          >
            确认替换
          </button>
        </div>
      </form>

      <p v-if="replaceError" class="error-text">{{ replaceError }}</p>
      <div v-if="replacePreview" class="import-result">
        <p>
          预览：将影响随笔 {{ replacePreview.blogs_matched }} 篇、游戏评测
          {{ replacePreview.games_matched }} 篇，共替换
          {{ replacePreview.total_replacements }} 处图片地址。
        </p>
        <ul v-if="(replacePreview.samples ?? []).length > 0" class="replace-samples">
          <li v-for="(sample, index) in replacePreview.samples" :key="index">
            <strong>{{ sample.title }}</strong>
            （{{ sample.target_type === 'blog' ? '随笔' : '游戏' }}，{{ sample.replacements }} 处）
            <br />
            <code>{{ sample.before }}</code>
            <br />
            → <code>{{ sample.after }}</code>
          </li>
        </ul>
        <p v-else class="muted">没有找到需要替换的图片地址。</p>
      </div>
      <div v-if="replaceResult" class="import-result">
        <p>
          替换完成：已更新随笔 {{ replaceResult.updated_blogs }} 篇、游戏评测
          {{ replaceResult.updated_games }} 篇，共替换
          {{ replaceResult.total_replacements }} 处图片地址。
        </p>
      </div>
    </article>

    <article class="panel">
      <header class="panel-head">
        <div>
          <h2>异步任务记录</h2>
          <span class="muted">记录图床扫描、游戏封面抓取与数据库备份的开始时间、结果和错误</span>
        </div>
      </header>

      <form class="filters" @submit.prevent="searchJobs">
        <label>
          <span>任务类型</span>
          <select v-model="filters.jobType">
            <option v-for="option in JOB_TYPE_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </label>
        <label>
          <span>状态</span>
          <select v-model="filters.status">
            <option v-for="option in STATUS_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </label>
        <div class="filter-actions">
          <button class="btn primary" type="submit">查询</button>
          <button class="btn" type="button" @click="resetFilters">重置</button>
        </div>
      </form>

      <p v-if="jobsError" class="error-text">{{ jobsError }}</p>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>类型</th>
              <th>状态</th>
              <th>开始时间</th>
              <th>结束时间</th>
              <th>参数 / 结果</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="(jobs?.items ?? []).length === 0">
              <td colspan="6" class="empty-cell">
                {{ jobsLoading ? '加载中…' : '暂无任务记录' }}
              </td>
            </tr>
            <tr v-for="job in jobs?.items ?? []" :key="job.id">
              <td class="mono">#{{ job.id }}</td>
              <td>{{ jobTypeLabel(job.job_type) }}</td>
              <td>
                <span class="status" :class="job.status">
                  {{ STATUS_LABELS[job.status ?? ''] ?? job.status }}
                </span>
              </td>
              <td>{{ formatTime(job.started_at) }}</td>
              <td>{{ formatTime(job.finished_at) }}</td>
              <td class="summary-cell" :title="jobSummary(job)">{{ jobSummary(job) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="pager">
        <span class="muted">共 {{ jobs?.total ?? 0 }} 条</span>
        <div class="pager-buttons">
          <button
            class="btn"
            type="button"
            :disabled="page <= 1 || jobsLoading"
            @click="goPage(page - 1)"
          >
            上一页
          </button>
          <span class="muted">{{ page }} / {{ totalPages }}</span>
          <button
            class="btn"
            type="button"
            :disabled="page >= totalPages || jobsLoading"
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
.system {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.page-bar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.page-bar h1 {
  margin: 0 0 6px;
  font-size: 20px;
}

.sub {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
}

.panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: #ffffff;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.panel-head h2 {
  margin: 0 0 4px;
  font-size: 15px;
}

.import-tip-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-left: 5px;
  padding: 2px;
  border: 0;
  background: none;
  color: var(--muted);
  cursor: pointer;
  vertical-align: middle;
  outline: none;
}

.import-tip-trigger:hover,
.import-tip-trigger:focus-visible {
  color: var(--brand-strong);
}

.import-tip-scroll {
  max-height: min(64vh, 560px);
  overflow-y: auto;
  padding-right: 4px;
}

.import-tip {
  font-size: 12px;
  line-height: 1.7;
  color: var(--text);
}

.import-tip p {
  margin: 0 0 8px;
}

.import-tip ul {
  margin: 0 0 8px;
  padding-left: 18px;
}

.import-tip li {
  margin-bottom: 3px;
}

.import-tip code {
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 11px;
  color: var(--brand-strong);
}

.import-tip .import-tip-note {
  color: var(--muted);
}

.import-tip pre {
  margin: 8px 0 0;
  padding: 10px;
  overflow-x: auto;
  border-radius: 8px;
  background: #f4f6ef;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 11px;
  line-height: 1.6;
  white-space: pre;
}

.replace-current {
  margin: 0;
  font-size: 12px;
  color: var(--muted);
}

.replace-current code,
.replace-samples code {
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 11px;
  color: var(--text);
  word-break: break-all;
}

.replace-samples {
  margin: 8px 0 0;
  padding-left: 18px;
  font-size: 12px;
  line-height: 1.7;
}

.replace-samples li {
  margin-bottom: 8px;
}

.muted {
  color: var(--muted);
  font-size: 12px;
}

.btn {
  border: 1px solid var(--border-strong);
  background: transparent;
  color: var(--muted-strong);
  border-radius: 8px;
  padding: 7px 14px;
  font-size: 13px;
  cursor: pointer;
}

.btn:hover:not(:disabled) {
  background: var(--border);
}

.btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.btn.primary {
  background: var(--brand);
  border-color: var(--brand);
  color: #fff;
}

.btn.primary:hover:not(:disabled) {
  background: var(--brand-strong);
}

.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px;
}

.filters label {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  color: var(--muted);
}

.filters select {
  min-width: 160px;
  height: 34px;
  padding: 0 8px;
  border-radius: 8px;
  border: 1px solid var(--border-strong);
  background: #ffffff;
  color: var(--text);
}

.import-form {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px;
}

.import-form label {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  color: var(--muted);
}

.import-form select,
.import-form input[type='text'] {
  min-width: 180px;
  height: 34px;
  padding: 0 8px;
  border-radius: 8px;
  border: 1px solid var(--border-strong);
  background: #ffffff;
  color: var(--text);
  font-size: 13px;
}

.import-form input[type='file'] {
  max-width: 320px;
  font-size: 13px;
  color: var(--text);
}

.import-result {
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(63, 155, 133, 0.08);
  font-size: 13px;
  color: var(--text);
}

.import-result p {
  margin: 0;
  line-height: 1.7;
}

.import-errors {
  margin: 8px 0 0;
  padding-left: 18px;
  max-height: 160px;
  overflow-y: auto;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.7;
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
  padding: 10px 8px;
  text-align: left;
  border-bottom: 1px solid var(--border);
  white-space: nowrap;
}

.data-table th {
  color: var(--muted);
  font-weight: 500;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
}

.summary-cell {
  max-width: 360px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.empty-cell {
  text-align: center !important;
  color: var(--muted);
  padding: 24px 8px !important;
}

.status {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 12px;
  background: var(--border-strong);
}

.status.success {
  color: var(--brand-strong);
  background: rgba(63, 155, 133, 0.14);
}

.status.failed {
  color: var(--danger);
  background: rgba(192, 57, 43, 0.14);
}

.status.running {
  color: var(--warning);
  background: rgba(183, 121, 31, 0.14);
}

.pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.pager-buttons {
  display: flex;
  align-items: center;
  gap: 8px;
}

.notice-text {
  margin: 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(63, 155, 133, 0.12);
  color: var(--brand-strong);
  font-size: 13px;
}

.error-text {
  margin: 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(192, 57, 43, 0.12);
  color: var(--danger);
  font-size: 13px;
}

.hint {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
}

.hint code {
  padding: 2px 6px;
  border-radius: 6px;
  background: #ffffff;
  color: var(--muted-strong);
}
</style>
