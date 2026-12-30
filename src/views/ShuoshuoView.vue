<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'

import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'

type Shuoshuo = components['schemas']['ShuoshuoItem']

const items = ref<Shuoshuo[]>([])
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const modalOpen = ref(false)
const editingId = ref<number | null>(null)
const form = reactive({ content: '' })

const count = computed(() => form.content.length)
const remaining = computed(() => 500 - count.value)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const { data, error: err } = await api.GET('/api/v1/admin/shuoshuos', {
      params: { query: { page: 1, page_size: 50 } },
    })
    if (err) throw new Error(apiMessage(err))
    items.value = (data?.data?.items ?? []) as Shuoshuo[]
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '加载失败'
  } finally {
    loading.value = false
  }
}

function openCreate() {
  editingId.value = null
  form.content = ''
  error.value = ''
  modalOpen.value = true
}

function openEdit(item: Shuoshuo) {
  editingId.value = item.id ?? null
  form.content = item.content ?? ''
  error.value = ''
  modalOpen.value = true
}

async function save() {
  if (saving.value) return
  const content = form.content.trim()
  if (!content) {
    error.value = '说说内容不能为空'
    return
  }
  if (content.length > 500) {
    error.value = '说说内容不能超过 500 个字符'
    return
  }
  saving.value = true
  error.value = ''
  try {
    if (editingId.value) {
      const { error: err } = await api.PATCH('/api/v1/admin/shuoshuos/{shuoshuo_id}', {
        params: { path: { shuoshuo_id: editingId.value } },
        body: { content },
      })
      if (err) throw new Error(apiMessage(err))
    } else {
      const { error: err } = await api.POST('/api/v1/admin/shuoshuos', {
        body: { content },
      })
      if (err) throw new Error(apiMessage(err))
    }
    modalOpen.value = false
    await load()
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '保存失败'
  } finally {
    saving.value = false
  }
}

async function remove(item: Shuoshuo) {
  if (!item.id || !window.confirm('确认删除这条说说？')) return
  const { error: err } = await api.DELETE('/api/v1/admin/shuoshuos/{shuoshuo_id}', {
    params: { path: { shuoshuo_id: item.id } },
  })
  if (err) {
    error.value = apiMessage(err)
    return
  }
  await load()
}

function formatTime(value?: string | null) {
  if (!value) return '—'
  return value.replace('T', ' ').slice(0, 16)
}

onMounted(load)
</script>

<template>
  <section>
    <div class="page-bar">
      <div>
        <h1>
          说说
          <Tip text="纯文本短记录，最多 500 字；前端按时间倒序懒加载，不支持评论与权限。" />
        </h1>
      </div>
      <button class="btn primary" type="button" @click="openCreate">新增说说</button>
    </div>

    <p v-if="error && !modalOpen" class="error-text">{{ error }}</p>

    <div class="panel">
      <p v-if="loading" class="muted">加载中…</p>
      <p v-else-if="items.length === 0" class="muted">还没有说说，点击右上角新增一条。</p>
      <table v-else class="data-table">
        <thead>
          <tr>
            <th style="width: 56%">内容</th>
            <th>创建时间</th>
            <th>最后修改</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in items" :key="item.id">
            <td style="white-space: pre-wrap; line-height: 1.7">{{ item.content }}</td>
            <td class="muted">{{ formatTime(item.created_at) }}</td>
            <td class="muted">{{ formatTime(item.updated_at) }}</td>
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
          <h2>{{ editingId ? '编辑说说' : '新增说说' }}</h2>
          <button class="btn" type="button" @click="modalOpen = false">关闭</button>
        </div>
        <div class="field">
          <label>内容（纯文本，最多 500 字）</label>
          <textarea v-model="form.content" rows="8" maxlength="500" placeholder="此刻在想什么…" />
          <p class="hint">剩余 {{ remaining }} 字</p>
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
