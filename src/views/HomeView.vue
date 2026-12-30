<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'

import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import { uploadImage } from '@/api/upload'
import ImageUrlInput from '@/components/ImageUrlInput.vue'
import type { components } from '@/api/schema'

type StaticBackground = components['schemas']['StaticBackground']
type AdminHomeTheme = components['schemas']['AdminHomeTheme']

const props = withDefaults(defineProps<{ section?: 'general' | 'static' | 'dynamic' }>(), {
  section: 'general',
})

const pageTitle = computed(() => {
  if (props.section === 'static') return '静态首页'
  if (props.section === 'dynamic') return '动态首页'
  return '首页设置'
})

type InteractionDraft = {
  x: number
  y: number
  scale: number
  action: 'external' | 'internal' | 'popup'
  link: string
  delay_ms: number
  image_hash: string
  image_url: string
  display_image_hash: string
  display_image_url: string
  click_image_hash: string
  click_image_url: string
}

const mode = ref<'static' | 'image'>('static')
const backgrounds = ref<StaticBackground[]>([])
const themes = ref<AdminHomeTheme[]>([])
const loading = ref(false)
const saving = ref(false)
const uploading = ref(false)
const error = ref('')
const message = ref('')

const modalOpen = ref(false)
const editingId = ref<number | null>(null)
const boardPreview = ref('')

const form = reactive({
  name: '',
  board_hash: '',
  is_default: false,
  interactions: [] as InteractionDraft[],
})

const defaultTheme = computed(() => themes.value.find((item) => item.is_default))

function emptyInteraction(): InteractionDraft {
  return {
    x: 50,
    y: 50,
    scale: 1,
    action: 'internal',
    link: '/blog',
    delay_ms: 300,
    image_hash: '',
    image_url: '',
    display_image_hash: '',
    display_image_url: '',
    click_image_hash: '',
    click_image_url: '',
  }
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [configResult, backgroundResult, themeResult] = await Promise.all([
      api.GET('/api/v1/site/config'),
      api.GET('/api/v1/admin/home/backgrounds'),
      api.GET('/api/v1/admin/home/themes'),
    ])
    const configMode = configResult.data?.data?.home?.mode
    mode.value = configMode === 'image' ? 'image' : 'static'
    backgrounds.value = (backgroundResult.data?.data ?? []) as StaticBackground[]
    themes.value = (themeResult.data?.data ?? []) as AdminHomeTheme[]
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '加载失败'
  } finally {
    loading.value = false
  }
}

async function setMode(value: 'static' | 'image') {
  if (mode.value === value) return
  saving.value = true
  error.value = ''
  message.value = ''
  try {
    const { error: failure } = await api.PATCH('/api/v1/admin/home/mode', {
      body: { mode: value },
    })
    if (failure) throw new Error(apiMessage(failure))
    mode.value = value
    message.value = value === 'image' ? '已切换到图片首页' : '已切换到静态首页'
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '切换失败'
  } finally {
    saving.value = false
  }
}

async function addBackground(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  uploading.value = true
  error.value = ''
  try {
    const image = await uploadImage(file, 'home')
    const { error: failure } = await api.POST('/api/v1/admin/home/backgrounds', {
      body: { image_hash: image.hash },
    })
    if (failure) throw new Error(apiMessage(failure))
    await load()
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '上传失败'
  } finally {
    uploading.value = false
  }
}

async function addBackgroundUrl(url: string) {
  uploading.value = true
  error.value = ''
  message.value = ''
  try {
    const { error: failure } = await api.POST('/api/v1/admin/home/backgrounds', {
      body: { image_hash: url },
    })
    if (failure) throw new Error(apiMessage(failure))
    await load()
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '添加背景失败'
  } finally {
    uploading.value = false
  }
}

function applyBoardUrl(url: string) {
  form.board_hash = url
  boardPreview.value = url
}

function applyInteractionUrl(
  index: number,
  field: 'image' | 'display' | 'click',
  url: string,
) {
  const target = form.interactions[index]
  if (!target) return
  if (field === 'image') {
    target.image_hash = url
    target.image_url = url
  } else if (field === 'display') {
    target.display_image_hash = url
    target.display_image_url = url
  } else {
    target.click_image_hash = url
    target.click_image_url = url
  }
}

async function removeBackground(row: StaticBackground) {
  if (!row.id || !window.confirm('删除这张背景配置？图片会保留在首页配置卷中。')) return
  const { error: failure } = await api.DELETE('/api/v1/admin/home/backgrounds/{background_id}', {
    params: { path: { background_id: row.id } },
  })
  if (failure) {
    error.value = apiMessage(failure)
    return
  }
  await load()
}

function openCreate() {
  editingId.value = null
  form.name = ''
  form.board_hash = ''
  form.is_default = themes.value.length === 0
  form.interactions = []
  boardPreview.value = ''
  error.value = ''
  modalOpen.value = true
}

function openEdit(theme: AdminHomeTheme) {
  editingId.value = theme.id ?? null
  form.name = theme.name ?? ''
  form.board_hash = theme.board_hash ?? ''
  form.is_default = Boolean(theme.is_default)
  form.interactions = (theme.interactions ?? []).map((item) => ({
    x: item.x ?? 50,
    y: item.y ?? 50,
    scale: item.scale ?? 1,
    action: (item.action as InteractionDraft['action']) ?? 'internal',
    link: item.link ?? '',
    delay_ms: item.delay_ms ?? 300,
    image_hash: item.image_hash ?? '',
    image_url: item.image_url ?? '',
    display_image_hash: item.display_image_hash ?? '',
    display_image_url: item.display_image_url ?? '',
    click_image_hash: item.click_image_hash ?? '',
    click_image_url: item.click_image_url ?? '',
  }))
  boardPreview.value = theme.board_url ?? ''
  error.value = ''
  modalOpen.value = true
}

async function uploadBoard(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  uploading.value = true
  error.value = ''
  try {
    const image = await uploadImage(file, 'home')
    form.board_hash = image.hash
    boardPreview.value = image.thumb400 ?? image.url
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '上传失败'
  } finally {
    uploading.value = false
  }
}

async function uploadInteractionImage(
  index: number,
  field: 'image' | 'display' | 'click',
  event: Event,
) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  uploading.value = true
  error.value = ''
  try {
    const image = await uploadImage(file, 'home')
    const target = form.interactions[index]
    if (!target) return
    if (field === 'image') {
      target.image_hash = image.hash
      target.image_url = image.thumb200 ?? image.url
    } else if (field === 'display') {
      target.display_image_hash = image.hash
      target.display_image_url = image.thumb200 ?? image.url
    } else {
      target.click_image_hash = image.hash
      target.click_image_url = image.thumb200 ?? image.url
    }
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '上传失败'
  } finally {
    uploading.value = false
  }
}

async function saveTheme() {
  if (!form.name.trim()) {
    error.value = '请填写主题名称'
    return
  }
  if (!form.board_hash) {
    error.value = '请先上传主题底板图片'
    return
  }
  saving.value = true
  error.value = ''
  message.value = ''
  const body = {
    name: form.name.trim(),
    board_hash: form.board_hash,
    is_default: form.is_default,
    interactions: form.interactions.map((item) => ({
      x: Number(item.x),
      y: Number(item.y),
      scale: Number(item.scale),
      action: item.action,
      link: item.link.trim() || null,
      delay_ms: Number(item.delay_ms),
      image_hash: item.image_hash || null,
      display_image_hash: item.display_image_hash || null,
      click_image_hash: item.click_image_hash || null,
    })),
  }
  try {
    if (editingId.value) {
      const { error: failure } = await api.PATCH('/api/v1/admin/home/themes/{theme_id}', {
        params: { path: { theme_id: editingId.value } },
        body,
      })
      if (failure) throw new Error(apiMessage(failure))
    } else {
      const { error: failure } = await api.POST('/api/v1/admin/home/themes', { body })
      if (failure) throw new Error(apiMessage(failure))
    }
    modalOpen.value = false
    message.value = '主题已保存'
    await load()
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '保存失败'
  } finally {
    saving.value = false
  }
}

async function setDefault(theme: AdminHomeTheme) {
  if (!theme.id) return
  const { error: failure } = await api.POST('/api/v1/admin/home/themes/{theme_id}/default', {
    params: { path: { theme_id: theme.id } },
  })
  if (failure) {
    error.value = apiMessage(failure)
    return
  }
  await load()
}

async function removeTheme(theme: AdminHomeTheme) {
  if (!theme.id || !window.confirm(`删除主题「${theme.name}」？图片会保留在首页配置卷中。`)) return
  const { error: failure } = await api.DELETE('/api/v1/admin/home/themes/{theme_id}', {
    params: { path: { theme_id: theme.id } },
  })
  if (failure) {
    error.value = apiMessage(failure)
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
        <h1>{{ pageTitle }}</h1>
      </div>
      <div v-if="props.section === 'general'" class="mode-switch">
        <button
          class="btn"
          :class="{ primary: mode === 'static' }"
          type="button"
          :disabled="saving"
          @click="setMode('static')"
        >
          静态首页
        </button>
        <button
          class="btn"
          :class="{ primary: mode === 'image' }"
          type="button"
          :disabled="saving"
          @click="setMode('image')"
        >
          图片首页
        </button>
      </div>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>
    <p v-if="message" class="ok-text">{{ message }}</p>
    <p v-if="loading" class="muted">加载中…</p>

    <div v-if="props.section === 'general'" class="stack">
      <div class="panel">
        <h2>默认首页形态</h2>
        <p class="muted">
          当前默认：{{ mode === 'image' ? '图片首页' : '静态首页' }}。访客仍可在前台手动切换到其他主题。
        </p>
        <div class="mode-cards">
          <button
            class="mode-card"
            :class="{ active: mode === 'static' }"
            type="button"
            :disabled="saving"
            @click="setMode('static')"
          >
            <strong>静态首页</strong>
            <span>背景图 + 主人信息 + 最新内容</span>
          </button>
          <button
            class="mode-card"
            :class="{ active: mode === 'image' }"
            type="button"
            :disabled="saving"
            @click="setMode('image')"
          >
            <strong>图片首页</strong>
            <span>主题底板 + 可交互热点</span>
          </button>
        </div>
        <div class="mode-links">
          <RouterLink class="btn" to="/home/static">管理静态首页背景</RouterLink>
          <RouterLink class="btn" to="/home/dynamic">管理动态首页主题</RouterLink>
        </div>
      </div>
    </div>

    <div v-else class="stack">
      <div v-if="props.section === 'static'" class="panel">
        <div class="panel-head">
          <div>
            <h2>静态首页背景</h2>
            <p class="muted">可以上传多张，访客每次打开随机抽取一张。</p>
          </div>
          <label class="btn primary">
            {{ uploading ? '上传中…' : '上传背景' }}
            <input type="file" accept="image/*" hidden @change="addBackground" />
          </label>
        </div>
        <ImageUrlInput
          label="使用 URL 添加背景"
          placeholder="粘贴图床背景图片 URL"
          @apply="addBackgroundUrl"
        />

        <p v-if="backgrounds.length === 0" class="muted">还没有背景图片。</p>
        <div v-else class="background-grid">
          <figure v-for="row in backgrounds" :key="row.id" class="background-card">
            <img :src="row.image_url" alt="" />
            <figcaption>
              <span class="muted">#{{ row.id }}</span>
              <button class="btn danger" type="button" @click="removeBackground(row)">
                删除配置
              </button>
            </figcaption>
          </figure>
        </div>
      </div>

      <div v-if="props.section === 'dynamic'" class="panel">
        <div class="panel-head">
          <div>
            <h2>图片首页主题</h2>
            <p class="muted">
              当前默认：{{ defaultTheme?.name ?? '未设置' }}；访客可在顶部「主题」中切换。
            </p>
          </div>
          <button class="btn primary" type="button" @click="openCreate">新增主题</button>
        </div>

        <p v-if="themes.length === 0" class="muted">还没有图片首页主题。</p>
        <table v-else class="data-table">
          <thead>
            <tr>
              <th>底板</th>
              <th>主题名称</th>
              <th>交互点</th>
              <th>默认</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="theme in themes" :key="theme.id">
              <td>
                <img v-if="theme.board_url" :src="theme.board_url" alt="" class="board-thumb" />
                <span v-else class="muted">无</span>
              </td>
              <td>{{ theme.name }}</td>
              <td class="muted">{{ theme.interactions?.length ?? 0 }} 个</td>
              <td>
                <span v-if="theme.is_default" class="tag">默认</span>
                <button v-else class="btn" type="button" @click="setDefault(theme)">
                  设为默认
                </button>
              </td>
              <td>
                <button class="btn" type="button" @click="openEdit(theme)">编辑</button>
                <button class="btn danger" type="button" @click="removeTheme(theme)">
                  删除
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="modalOpen" class="modal-backdrop">
      <form class="modal-card" @submit.prevent="saveTheme">
        <div class="modal-head">
          <h2>{{ editingId ? '编辑主题' : '新增主题' }}</h2>
          <button class="btn" type="button" @click="modalOpen = false">关闭</button>
        </div>

        <div class="field-row">
          <div class="field">
            <label>主题名称</label>
            <input v-model="form.name" placeholder="例如：麦田夜色" />
          </div>
          <div class="field">
            <label>默认主题</label>
            <label class="checkbox-row">
              <input v-model="form.is_default" type="checkbox" />
              设为默认（访客未选择时使用）
            </label>
          </div>
        </div>

        <div class="field">
          <label>
            底板图片
            <Tip text="底板会上传到系统相册「首页配置卷」。" />
          </label>
          <div class="board-row">
            <img v-if="boardPreview" :src="boardPreview" alt="" class="board-preview" />
            <span v-else class="board-preview empty">未上传</span>
            <label class="btn">
              {{ uploading ? '上传中…' : '上传底板' }}
              <input type="file" accept="image/*" hidden @change="uploadBoard" />
            </label>
          </div>
          <ImageUrlInput
            placeholder="或粘贴图床底板图片 URL"
            @apply="applyBoardUrl"
          />
        </div>

        <div class="interactions-head">
          <div>
            <h3>
              交互点
              <Tip text="坐标为中心点相对底板的百分比（0–100）。缩放系数 1 表示按图片原始尺寸相对底板显示；交互点默认图片、悬停图片、点击图片均可选，未配置悬停/点击图片时沿用默认图。" />
            </h3>
          </div>
          <button
            class="btn"
            type="button"
            @click="form.interactions.push(emptyInteraction())"
          >
            添加交互点
          </button>
        </div>

        <div v-if="form.interactions.length === 0" class="muted">
          还没有交互点，访客只能浏览底板。
        </div>
        <div
          v-for="(item, index) in form.interactions"
          :key="index"
          class="interaction-editor"
        >
          <div class="interaction-title">
            <strong>交互点 {{ index + 1 }}</strong>
            <button
              class="btn danger"
              type="button"
              @click="form.interactions.splice(index, 1)"
            >
              移除
            </button>
          </div>
          <div class="field-row">
            <div class="field">
              <label>中心 X（%）</label>
              <input v-model.number="item.x" type="number" step="0.1" min="0" max="100" />
            </div>
            <div class="field">
              <label>中心 Y（%）</label>
              <input v-model.number="item.y" type="number" step="0.1" min="0" max="100" />
            </div>
            <div class="field">
              <label>缩放系数</label>
              <input v-model.number="item.scale" type="number" step="0.01" min="0.05" max="10" />
            </div>
          </div>
          <div class="field-row">
            <div class="field">
              <label>交互类型</label>
              <select v-model="item.action">
                <option value="external">外部跳转（新页面）</option>
                <option value="internal">内部跳转（当前页）</option>
                <option value="popup">弹出图片（可嵌套主题）</option>
              </select>
            </div>
            <div class="field">
              <label>跳转链接 / 主题 ID</label>
              <input
                v-model="item.link"
                :placeholder="
                  item.action === 'external'
                    ? 'https://example.com'
                    : item.action === 'internal'
                      ? '/blog'
                      : '留空或填写主题 ID'
                "
              />
            </div>
            <div class="field">
              <label>延迟（毫秒）</label>
              <input v-model.number="item.delay_ms" type="number" min="0" max="10000" />
            </div>
          </div>
          <div class="field-row">
            <div class="field">
              <label>交互点默认图片</label>
              <div class="image-upload-row">
                <img v-if="item.image_url" :src="item.image_url" alt="" />
                <label class="btn">
                  上传
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    @change="uploadInteractionImage(index, 'image', $event)"
                  />
                </label>
                <button
                  v-if="item.image_url"
                  class="btn"
                  type="button"
                  @click="((item.image_hash = ''), (item.image_url = ''))"
                >
                  清除
                </button>
              </div>
              <ImageUrlInput
                label="使用 URL"
                placeholder="粘贴默认图片 URL"
                @apply="applyInteractionUrl(index, 'image', $event)"
              />
            </div>
            <div class="field">
              <label>悬停显示图片</label>
              <div class="image-upload-row">
                <img v-if="item.display_image_url" :src="item.display_image_url" alt="" />
                <label class="btn">
                  上传
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    @change="uploadInteractionImage(index, 'display', $event)"
                  />
                </label>
                <button
                  v-if="item.display_image_url"
                  class="btn"
                  type="button"
                  @click="((item.display_image_hash = ''), (item.display_image_url = ''))"
                >
                  清除
                </button>
              </div>
              <ImageUrlInput
                label="使用 URL"
                placeholder="粘贴悬停图片 URL"
                @apply="applyInteractionUrl(index, 'display', $event)"
              />
            </div>
            <div class="field">
              <label>点击显示图片</label>
              <div class="image-upload-row">
                <img v-if="item.click_image_url" :src="item.click_image_url" alt="" />
                <label class="btn">
                  上传
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    @change="uploadInteractionImage(index, 'click', $event)"
                  />
                </label>
                <button
                  v-if="item.click_image_url"
                  class="btn"
                  type="button"
                  @click="((item.click_image_hash = ''), (item.click_image_url = ''))"
                >
                  清除
                </button>
              </div>
              <ImageUrlInput
                label="使用 URL"
                placeholder="粘贴点击图片 URL"
                @apply="applyInteractionUrl(index, 'click', $event)"
              />
            </div>
          </div>
        </div>

        <p v-if="error" class="error-text">{{ error }}</p>

        <div class="modal-actions">
          <button class="btn primary" type="submit" :disabled="saving">
            {{ saving ? '保存中…' : '保存主题' }}
          </button>
        </div>
      </form>
    </div>
  </section>
</template>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.mode-switch {
  display: flex;
  gap: 8px;
}

.mode-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
  margin: 14px 0;
}

.mode-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 16px;
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  background: var(--panel-soft);
  color: var(--text);
  font-size: 13px;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
}

.mode-card strong {
  font-size: 15px;
}

.mode-card span {
  color: var(--muted);
  font-size: 12px;
}

.mode-card:hover {
  border-color: var(--brand);
}

.mode-card.active {
  border-color: var(--brand);
  background: var(--brand-soft);
  box-shadow: 0 0 0 3px var(--brand-softer);
}

.mode-card.active strong {
  color: var(--brand-strong);
}

.mode-links {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.panel-head h2 {
  margin: 0 0 4px;
  font-size: 16px;
}

.ok-text {
  color: var(--brand-strong);
  font-size: 13px;
}

.background-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
}

.background-card {
  margin: 0;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid var(--border);
  background: var(--panel-soft);
}

.background-card img {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
}

.background-card figcaption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
}

.board-thumb {
  width: 88px;
  height: 52px;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid var(--border);
}

.tag {
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--brand-soft);
  color: var(--brand-strong);
  font-size: 11px;
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  justify-content: flex-end;
  padding: 24px;
  background: rgba(16, 33, 28, 0.45);
}

.modal-card {
  width: min(560px, 100%);
  height: calc(100vh - 48px);
  overflow-y: auto;
  padding: 22px;
  border-radius: 14px;
  border: 1px solid var(--border);
  background: var(--panel);
  box-shadow: 0 30px 80px rgba(16, 33, 28, 0.22);
}

.modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.modal-head h2 {
  margin: 0;
  font-size: 17px;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.checkbox-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 0;
  font-size: 13px;
  color: var(--muted);
}

.board-row {
  display: flex;
  align-items: flex-end;
  gap: 12px;
}

.board-preview {
  width: 140px;
  height: 84px;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid var(--border);
}

.board-preview.empty {
  display: grid;
  place-items: center;
  color: var(--muted);
  font-size: 12px;
}

.interactions-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin: 18px 0 10px;
}

.interactions-head h3 {
  margin: 0 0 4px;
  font-size: 14px;
}

.interaction-editor {
  margin-bottom: 12px;
  padding: 14px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--panel-soft);
}

.interaction-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  font-size: 13px;
}

.image-upload-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.image-upload-row img {
  width: 52px;
  height: 40px;
  object-fit: cover;
  border-radius: 6px;
  border: 1px solid var(--border);
}
</style>
