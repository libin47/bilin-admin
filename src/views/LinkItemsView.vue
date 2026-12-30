<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'

import ImagePicker from '@/components/ImagePicker.vue'
import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'

type AdminLinkItem = components['schemas']['AdminLinkItem']
type LinkTag = components['schemas']['LinkTag']

const props = defineProps<{ kind: 'collection' | 'site' }>()

const meta = computed(() =>
  props.kind === 'collection'
    ? {
        title: '收藏',
        volume: '收藏卷',
      }
    : {
        title: '站点',
        volume: '站点卷',
      },
)

const items = ref<AdminLinkItem[]>([])
const tags = ref<LinkTag[]>([])
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const modalOpen = ref(false)
const editingId = ref<number | null>(null)
const tag = ref('')
const keyword = ref('')
const coverUrl = ref('')

const form = reactive({
  name: '',
  tags: '',
  description: '',
  url: '',
  cover_hash: '',
})

async function fetchList() {
  loading.value = true
  error.value = ''
  try {
    const query = {
      page: 1,
      page_size: 100,
      tag: tag.value || undefined,
      q: keyword.value.trim() || undefined,
    }
    if (props.kind === 'collection') {
      const { data, error: err } = await api.GET('/api/v1/admin/collections', {
        params: { query },
      })
      if (err) throw new Error(apiMessage(err))
      items.value = (data?.data?.items ?? []) as AdminLinkItem[]
      tags.value = (data?.data?.tags ?? []) as LinkTag[]
    } else {
      const { data, error: err } = await api.GET('/api/v1/admin/sites', {
        params: { query },
      })
      if (err) throw new Error(apiMessage(err))
      items.value = (data?.data?.items ?? []) as AdminLinkItem[]
      tags.value = (data?.data?.tags ?? []) as LinkTag[]
    }
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '加载失败'
  } finally {
    loading.value = false
  }
}

function openCreate() {
  editingId.value = null
  Object.assign(form, { name: '', tags: '', description: '', url: '', cover_hash: '' })
  coverUrl.value = ''
  error.value = ''
  modalOpen.value = true
}

function openEdit(item: AdminLinkItem) {
  editingId.value = item.id ?? null
  Object.assign(form, {
    name: item.name ?? '',
    tags: (item.tags ?? []).join(', '),
    description: item.description ?? '',
    url: item.url ?? '',
    cover_hash: item.cover_hash ?? '',
  })
  coverUrl.value = item.cover_url ?? ''
  error.value = ''
  modalOpen.value = true
}

async function save() {
  if (saving.value) return
  const name = form.name.trim()
  const url = form.url.trim()
  if (!name || !url) {
    error.value = '请填写名称与链接地址'
    return
  }
  const body = {
    name,
    tags: form.tags
      .split(/[,，\n]/)
      .map((item) => item.trim())
      .filter(Boolean),
    description: form.description.trim(),
    url,
    cover_hash: form.cover_hash || null,
  }
  saving.value = true
  error.value = ''
  try {
    if (props.kind === 'collection') {
      if (editingId.value) {
        const { error: err } = await api.PATCH('/api/v1/admin/collections/{item_id}', {
          params: { path: { item_id: editingId.value } },
          body,
        })
        if (err) throw new Error(apiMessage(err))
      } else {
        const { error: err } = await api.POST('/api/v1/admin/collections', { body })
        if (err) throw new Error(apiMessage(err))
      }
    } else if (editingId.value) {
      const { error: err } = await api.PATCH('/api/v1/admin/sites/{item_id}', {
        params: { path: { item_id: editingId.value } },
        body,
      })
      if (err) throw new Error(apiMessage(err))
    } else {
      const { error: err } = await api.POST('/api/v1/admin/sites', { body })
      if (err) throw new Error(apiMessage(err))
    }
    modalOpen.value = false
    await fetchList()
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '保存失败'
  } finally {
    saving.value = false
  }
}

async function remove(item: AdminLinkItem) {
  if (!item.id || !window.confirm(`确认删除「${item.name}」？相册中的封面图片会保留。`)) return
  try {
    if (props.kind === 'collection') {
      const { error: err } = await api.DELETE('/api/v1/admin/collections/{item_id}', {
        params: { path: { item_id: item.id } },
      })
      if (err) throw new Error(apiMessage(err))
    } else {
      const { error: err } = await api.DELETE('/api/v1/admin/sites/{item_id}', {
        params: { path: { item_id: item.id } },
      })
      if (err) throw new Error(apiMessage(err))
    }
    await fetchList()
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '删除失败'
  }
}

function clearCover() {
  form.cover_hash = ''
  coverUrl.value = ''
}

watch(
  () => props.kind,
  () => {
    tag.value = ''
    keyword.value = ''
    modalOpen.value = false
    void fetchList()
  },
)

onMounted(fetchList)
</script>

<template>
  <section>
    <div class="page-bar">
      <div>
        <h1>{{ meta.title }}</h1>
      </div>
      <button class="btn primary" type="button" @click="openCreate">
        新增{{ meta.title }}
      </button>
    </div>

    <div class="panel" style="margin-bottom: 16px">
      <div class="field-row">
        <div class="field">
          <label>按标签筛选</label>
          <select v-model="tag" @change="fetchList">
            <option value="">全部标签</option>
            <option v-for="item in tags" :key="item.tag" :value="item.tag">
              {{ item.tag }}（{{ item.count }}）
            </option>
          </select>
        </div>
        <div class="field">
          <label>关键词搜索</label>
          <div style="display: flex; gap: 8px">
            <input
              v-model="keyword"
              placeholder="名称、描述、链接或标签"
              @keydown.enter.prevent="fetchList"
            />
            <button class="btn" type="button" @click="fetchList">搜索</button>
          </div>
        </div>
      </div>
    </div>

    <p v-if="error && !modalOpen" class="error-text">{{ error }}</p>

    <div class="panel">
      <p v-if="loading" class="muted">加载中…</p>
      <p v-else-if="items.length === 0" class="muted">还没有{{ meta.title }}。</p>
      <table v-else class="data-table">
        <thead>
          <tr>
            <th>封面</th>
            <th>名称 / 描述</th>
            <th>标签</th>
            <th>链接</th>
            <th>创建时间</th>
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
                class="cover-thumb"
              />
              <span v-else class="muted">无封面</span>
            </td>
            <td>
              <strong>{{ item.name }}</strong>
              <p v-if="item.description" class="muted" style="margin: 2px 0 0">
                {{ item.description }}
              </p>
            </td>
            <td class="muted">{{ (item.tags ?? []).join(' / ') || '—' }}</td>
            <td>
              <a :href="item.url" target="_blank" rel="noreferrer">{{ item.url }}</a>
            </td>
            <td class="muted">{{ item.created_at?.slice(0, 10) }}</td>
            <td>
              <button class="btn" type="button" @click="openEdit(item)">编辑</button>
              <button class="btn danger" type="button" @click="remove(item)">删除</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="modalOpen" class="modal-backdrop">
      <form class="modal-card" @submit.prevent="save">
        <div class="modal-head">
          <h2>{{ editingId ? `编辑${meta.title}` : `新增${meta.title}` }}</h2>
          <button class="btn" type="button" @click="modalOpen = false">关闭</button>
        </div>

        <div class="field-row">
          <div class="field">
            <label>名称</label>
            <input v-model="form.name" maxlength="120" placeholder="名称" />
          </div>
          <div class="field">
            <label>标签（逗号分隔）</label>
            <input v-model="form.tags" placeholder="工具, 设计" />
          </div>
        </div>

        <div class="field">
          <label>链接地址</label>
          <input v-model="form.url" placeholder="https://example.com" />
        </div>

        <div class="field">
          <label>描述</label>
          <textarea v-model="form.description" rows="3" maxlength="500" />
        </div>

        <div class="field">
          <label>封面图片（可选）</label>
          <div style="display: flex; align-items: flex-start; gap: 12px; flex-wrap: wrap">
            <ImagePicker
              v-model:hash="form.cover_hash"
              v-model:url="coverUrl"
              :label="`${meta.title}封面`"
              purpose="system"
              aspect="16 / 10"
              :hint="`上传后自动归档至系统相册「${meta.volume}」`"
            />
            <button
              v-if="form.cover_hash"
              class="btn danger"
              type="button"
              @click="clearCover"
            >
              清除封面
            </button>
          </div>
        </div>

        <p v-if="error" class="error-text">{{ error }}</p>

        <div class="modal-actions">
          <button class="btn primary" type="submit" :disabled="saving">
            {{ saving ? '保存中…' : '保存' }}
          </button>
        </div>
      </form>
    </div>
  </section>
</template>

<style scoped>
.cover-thumb {
  width: 72px;
  height: 46px;
  object-fit: cover;
  border-radius: 6px;
  border: 1px solid var(--border);
}
</style>
