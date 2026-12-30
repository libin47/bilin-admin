<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { NPopover } from 'naive-ui'

import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import { uploadImage } from '@/api/upload'
import ImageUrlInput from '@/components/ImageUrlInput.vue'
import type { components } from '@/api/schema'

type Album = components['schemas']['Album']
type AdminVolumeDetail = components['schemas']['AdminVolumeDetail']

type EditorExif = Record<string, unknown> | null

type EditorItem = {
  key: string
  image_id: number | null
  hash: string
  url: string
  thumb: string
  description: string
  date: string
  exif: EditorExif
}

type ExifRow = { label: string; value: string }

function exifText(value: unknown): string {
  if (value === null || value === undefined) return ''
  return String(value).trim()
}

function exifRows(exif: EditorExif): ExifRow[] {
  if (!exif) return []
  const rows: ExifRow[] = []
  const add = (label: string, value: unknown) => {
    const text = exifText(value)
    if (text) rows.push({ label, value: text })
  }
  add('相机型号', exif.camera)
  add('镜头', exif.lens)
  add('光圈', exif.aperture)
  add('快门', exif.shutter)
  add('ISO', exif.iso)
  const focal = exifText(exif.focal_length)
  const focal35 = exifText(exif.focal_length_35mm)
  if (focal && focal35) {
    rows.push({ label: '焦距', value: `${focal}（等效 ${focal35}）` })
  } else if (focal) {
    rows.push({ label: '焦距', value: focal })
  } else if (focal35) {
    rows.push({ label: '焦距', value: `等效 ${focal35}` })
  }
  return rows
}

let itemSeq = 0
function nextKey() {
  itemSeq += 1
  return `item-${itemSeq}`
}

function todayText() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

const route = useRoute()
const router = useRouter()

const albums = ref<Album[]>([])
const items = ref<EditorItem[]>([])
const coverHash = ref('')
const isSystem = ref(false)
const uploading = ref(false)
const saving = ref(false)
const error = ref('')
const message = ref('')

const volumeId = computed(() => {
  const raw = route.params.id
  return typeof raw === 'string' && raw ? Number(raw) : null
})

const imageCount = computed(
  () => items.value.filter((item) => item.image_id !== null).length,
)
const noteCount = computed(
  () => items.value.filter((item) => item.image_id === null).length,
)

const form = reactive({
  album_id: '' as number | string,
  name: '',
  description: '',
  access_type: 'public',
  question: '',
  answers: '',
  user_ids: '',
})

function toEditorItem(item: {
  image_id?: number | null
  hash?: string | null
  url?: string | null
  thumb400?: string | null
  thumb200?: string | null
  description?: string | null
  date?: string | null
  exif?: Record<string, unknown> | null
}): EditorItem {
  return {
    key: nextKey(),
    image_id: item.image_id ?? null,
    hash: item.hash ?? '',
    url: item.url ?? '',
    thumb: item.thumb400 ?? item.thumb200 ?? item.url ?? '',
    description: item.description ?? '',
    date: item.date ?? todayText(),
    exif: item.exif ?? null,
  }
}

async function loadAlbums() {
  const { data } = await api.GET('/api/v1/admin/albums')
  albums.value = (data?.data ?? []) as Album[]
}

async function loadVolume(id: number) {
  const { data, error: err } = await api.GET('/api/v1/admin/volumes/{volume_id}', {
    params: { path: { volume_id: id } },
  })
  if (err || !data?.data) {
    error.value = apiMessage(err)
    return
  }
  const detail = data.data as AdminVolumeDetail
  form.album_id = detail.album_id ?? ''
  form.name = detail.name ?? ''
  form.description = detail.description ?? ''
  form.access_type = detail.access_type ?? 'public'
  const payload = detail.access_payload as
    | { question?: string; answers?: string[]; user_ids?: number[] }
    | null
    | undefined
  form.question = payload?.question ?? ''
  form.answers = (payload?.answers ?? []).join('\n')
  form.user_ids = (payload?.user_ids ?? []).join(', ')
  isSystem.value = Boolean(detail.is_system)
  items.value = (detail.items ?? []).map(toEditorItem)
  coverHash.value = detail.cover_hash ?? ''
}

function buildAccessPayload() {
  if (form.access_type === 'question') {
    return {
      question: form.question.trim(),
      answers: form.answers
        .split('\n')
        .map((item) => item.trim())
        .filter(Boolean),
    }
  }
  if (form.access_type === 'specified') {
    return {
      user_ids: form.user_ids
        .split(/[,，\s]+/)
        .map((item) => Number(item))
        .filter((item) => Number.isInteger(item) && item > 0),
    }
  }
  return null
}

async function addFiles(files: FileList | File[]) {
  const list = Array.from(files)
  if (list.length === 0) return
  uploading.value = true
  error.value = ''
  try {
    for (const file of list) {
      const image = await uploadImage(file, 'content')
      items.value.push(
        toEditorItem({
          image_id: image.id,
          hash: image.hash,
          url: image.url,
          thumb400: image.thumb400,
          thumb200: image.thumb200,
          date: todayText(),
          exif: image.exif ?? null,
        }),
      )
    }
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '上传失败'
  } finally {
    uploading.value = false
  }
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  if (input.files) addFiles(input.files)
  input.value = ''
}

function onDrop(event: DragEvent) {
  const files = event.dataTransfer?.files
  if (files) addFiles(files)
}

function addNote() {
  items.value.push(
    toEditorItem({ image_id: null, description: '', date: todayText() }),
  )
}

function move(index: number, delta: number) {
  const target = index + delta
  if (target < 0 || target >= items.value.length) return
  const list = items.value
  const item = list[index]
  if (!item) return
  list.splice(index, 1)
  list.splice(target, 0, item)
}

function removeItem(index: number) {
  const [item] = items.value.splice(index, 1)
  if (item && item.image_id !== null && item.hash === coverHash.value) {
    coverHash.value = ''
  }
}

async function save() {
  if (!form.album_id) {
    error.value = '请选择所属相册'
    return
  }
  saving.value = true
  error.value = ''
  message.value = ''
  try {
    const body = {
      album_id: Number(form.album_id),
      name: form.name.trim(),
      description: form.description.trim() || null,
      access_type: form.access_type,
      access_payload: buildAccessPayload(),
    }
    let id = volumeId.value
    if (id) {
      const { error: err } = await api.PATCH('/api/v1/admin/volumes/{volume_id}', {
        params: { path: { volume_id: id } },
        body,
      })
      if (err) throw new Error(apiMessage(err))
    } else {
      const { data, error: err } = await api.POST('/api/v1/admin/volumes', { body })
      if (err || !data?.data?.id) throw new Error(apiMessage(err))
      id = data.data.id
    }

    const { data: saved, error: imageError } = await api.PUT(
      '/api/v1/admin/volumes/{volume_id}/images',
      {
        params: { path: { volume_id: id } },
        body: {
          items: items.value.map((item) => ({
            image_id: item.image_id,
            description: item.description.trim() || null,
            date: item.date || null,
          })),
          cover_hash: coverHash.value || null,
        },
      },
    )
    if (imageError || !saved?.data) throw new Error(apiMessage(imageError))
    const detail = saved.data as AdminVolumeDetail
    items.value = (detail.items ?? []).map(toEditorItem)
    coverHash.value = detail.cover_hash ?? ''

    if (!volumeId.value && id != null) {
      await router.replace({ name: 'album-volume-edit', params: { id } })
    }
    message.value = '已保存'
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '保存失败'
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  await loadAlbums()
  if (volumeId.value) await loadVolume(volumeId.value)
  else if (albums.value.length > 0) form.album_id = albums.value[0]?.id ?? ''
  const albumQuery = route.query.album_id
  if (!volumeId.value && typeof albumQuery === 'string' && albumQuery) {
    form.album_id = Number(albumQuery)
  }
})
</script>

<template>
  <section>
    <div class="page-bar">
      <div>
        <h1>
          {{ volumeId ? '编辑卷' : '新建卷' }}
          <Tip text="封面从图片条目中选择；未选择时使用首张图片。每个条目可填写描述与日期，也支持只含文字内容的便笺。" />
        </h1>
      </div>
      <div>
        <RouterLink class="btn" to="/albums/volumes">返回卷管理</RouterLink>
        <button class="btn primary" type="button" :disabled="saving" @click="save">
          {{ saving ? '保存中…' : '保存' }}
        </button>
      </div>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>
    <p v-if="message" class="hint">{{ message }}</p>

    <div class="panel" style="margin-bottom: 16px">
      <div class="field-row">
        <div class="field">
          <label>所属相册</label>
          <select v-model="form.album_id" :disabled="isSystem">
            <option v-for="album in albums" :key="album.id" :value="album.id">
              {{ album.name }}
            </option>
          </select>
        </div>
        <div class="field">
          <label>卷名称</label>
          <input v-model="form.name" :readonly="isSystem" placeholder="如：春日山行" />
        </div>
        <div class="field">
          <label>访问权限</label>
          <select v-model="form.access_type">
            <option value="public">公开</option>
            <option value="hidden">仅主人</option>
            <option value="question">答题可见</option>
            <option value="login">登录可见</option>
            <option value="verified">审核可见</option>
            <option value="specified">指定可见</option>
          </select>
        </div>
      </div>

      <div class="field" style="margin-bottom: 12px">
        <label>描述</label>
        <textarea v-model="form.description" rows="2" placeholder="可选" />
      </div>

      <div v-if="form.access_type === 'question'" class="field-row">
        <div class="field">
          <label>问题</label>
          <input v-model="form.question" placeholder="这卷照片拍在哪座山？" />
        </div>
        <div class="field">
          <label>答案（每行一个，忽略大小写与空格）</label>
          <textarea v-model="form.answers" rows="2" />
        </div>
      </div>

      <div v-if="form.access_type === 'specified'" class="field">
        <label>指定用户 ID（逗号分隔）</label>
        <input v-model="form.user_ids" placeholder="3, 8, 12" />
      </div>

      <p v-if="isSystem" class="hint">系统卷不允许改名或移动到其他册，可编辑描述、内容与权限。</p>
    </div>

    <div class="panel">
      <div class="image-head">
        <h2>内容条目</h2>
        <span class="muted">
          {{ imageCount }} 张 · {{ noteCount }} 条便笺 · 封面：{{ coverHash ? '已选' : '首张' }}
        </span>
      </div>

      <label
        class="drop-zone"
        @dragover.prevent
        @drop.prevent="onDrop"
      >
        <input type="file" accept="image/*" multiple hidden @change="onFileChange" />
        <span>{{ uploading ? '上传中…' : '拖拽图片到此处，或点击选择文件' }}</span>
      </label>
      <div class="editor-tools">
        <button class="btn" type="button" @click="addNote">添加文字便笺</button>
        <ImageUrlInput
          label="使用 URL 封面"
          placeholder="粘贴卷内图片的图床 URL 设为封面"
          @apply="coverHash = $event"
        />
      </div>

      <p v-if="items.length === 0" class="muted">还没有任何条目。</p>
      <div v-else class="item-grid">
        <div
          v-for="(item, index) in items"
          :key="item.key"
          class="item-card"
          :class="{
            'is-cover': item.image_id !== null && item.hash === coverHash,
            'is-note': item.image_id === null,
          }"
        >
          <div v-if="item.image_id !== null" class="item-preview">
            <img :src="item.thumb || item.url" alt="" />
          </div>
          <div v-else class="item-preview note-preview">
            <span>{{ item.description || '文字便笺' }}</span>
          </div>

          <div class="item-fields">
            <div class="field-head">
              <label>描述</label>
              <NPopover
                v-if="item.image_id !== null && exifRows(item.exif).length > 0"
                trigger="hover"
                placement="top-end"
                :show-arrow="false"
                :delay="100"
                :duration="100"
                :style="{ padding: '10px 12px', borderRadius: '10px' }"
              >
                <template #trigger>
                  <button
                    class="exif-trigger"
                    type="button"
                    aria-label="查看 EXIF 信息"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        d="M4 7.5h3l1.5-2h7L17 7.5h3a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 20 19H4a1.5 1.5 0 0 1-1.5-1.5V9A1.5 1.5 0 0 1 4 7.5Z"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.6"
                        stroke-linejoin="round"
                      />
                      <circle
                        cx="12"
                        cy="13.2"
                        r="3.1"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.6"
                      />
                    </svg>
                  </button>
                </template>
                <div class="exif-popover">
                  <div
                    v-for="row in exifRows(item.exif)"
                    :key="row.label"
                    class="exif-row"
                  >
                    <span class="exif-label">{{ row.label }}</span>
                    <span class="exif-value">{{ row.value }}</span>
                  </div>
                </div>
              </NPopover>
            </div>
            <textarea
              v-if="item.image_id === null"
              v-model="item.description"
              rows="2"
              placeholder="写点什么…"
            />
            <input
              v-else
              v-model="item.description"
              placeholder="可选，显示在图片下方"
            />
            <label>日期</label>
            <input v-model="item.date" type="date" />
          </div>

          <div class="image-actions">
            <button class="mini" type="button" @click="move(index, -1)">↑</button>
            <button class="mini" type="button" @click="move(index, 1)">↓</button>
            <button
              v-if="item.image_id !== null"
              class="mini"
              type="button"
              @click="coverHash = item.hash"
            >
              封面
            </button>
            <button
              class="mini danger"
              type="button"
              @click="removeItem(index)"
            >
              移除
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.image-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 12px;
}

.image-head h2 {
  margin: 0;
  font-size: 15px;
}

.drop-zone {
  display: grid;
  place-items: center;
  padding: 22px;
  margin-bottom: 14px;
  border: 1px dashed var(--border-strong);
  border-radius: 10px;
  color: var(--muted);
  font-size: 13px;
  cursor: pointer;
}

.drop-zone:hover {
  border-color: rgba(63, 155, 133, 0.6);
  color: var(--muted-strong);
}

.editor-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px;
  margin-bottom: 14px;
}

.item-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 12px;
}

.item-card {
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  overflow: hidden;
  background: #ffffff;
  display: flex;
  flex-direction: column;
}

.item-card.is-cover {
  border-color: var(--brand);
  box-shadow: 0 0 0 1px rgba(63, 155, 133, 0.5);
}

.item-card.is-note {
  border-style: dashed;
}

.item-preview img {
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  display: block;
}

.note-preview {
  min-height: 100px;
  padding: 14px;
  background: #fff3b0;
  color: #6a5528;
  font-size: 13px;
  line-height: 1.7;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.item-fields {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 8px 0;
}

.item-fields label {
  font-size: 11px;
  color: var(--muted);
}

.field-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-height: 18px;
}

.exif-trigger {
  display: inline-grid;
  place-items: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 50%;
  background: transparent;
  color: var(--muted);
  cursor: help;
  transition:
    color 0.15s ease,
    background 0.15s ease,
    border-color 0.15s ease;
}

.exif-trigger svg {
  display: block;
  width: 13px;
  height: 13px;
}

.exif-trigger:hover,
.exif-trigger:focus-visible {
  color: var(--brand-strong);
  background: rgba(63, 155, 133, 0.1);
  border-color: rgba(63, 155, 133, 0.3);
  outline: none;
}

.exif-popover {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 180px;
  max-width: 240px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text);
}

.exif-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.exif-label {
  flex: none;
  color: var(--muted);
}

.exif-value {
  text-align: right;
  overflow-wrap: anywhere;
}

.item-fields input,
.item-fields textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 6px 8px;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  font-size: 12px;
  font-family: inherit;
  resize: vertical;
}

.image-actions {
  display: flex;
  gap: 4px;
  padding: 8px;
  margin-top: auto;
}

.mini {
  flex: 1;
  padding: 3px 0;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  background: transparent;
  color: var(--muted);
  font-size: 11px;
  cursor: pointer;
}

.mini:hover {
  color: var(--text);
}

.mini.danger {
  color: var(--danger);
}
</style>
