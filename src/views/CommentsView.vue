<script setup lang="ts">
import { onMounted, ref } from 'vue'

import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'

type AdminCommentItem = components['schemas']['AdminCommentItem']

const tabs = [
  { key: 'unread', label: '未读' },
  { key: 'all', label: '所有' },
  { key: 'spam', label: '垃圾' },
] as const

type TabKey = (typeof tabs)[number]['key']
type CommentStatus = 'unread' | 'read' | 'spam'

const TARGET_LABEL: Record<string, string> = {
  blog: '随笔',
  volume: '相册卷',
  game: '游戏',
  page: '页面',
  footprint: '足迹',
}

const STATUS_LABEL: Record<string, string> = {
  unread: '未读',
  read: '已读',
  spam: '垃圾',
}

const pageSize = 30

const status = ref<TabKey>('unread')
const items = ref<AdminCommentItem[]>([])
const total = ref(0)
const page = ref(1)
const error = ref('')
const replying = ref<AdminCommentItem | null>(null)
const replyContent = ref('')
const replySubmitting = ref(false)

async function load() {
  error.value = ''
  const { data, error: err } = await api.GET('/api/v1/admin/comments', {
    params: {
      query: { status: status.value, page: page.value, page_size: pageSize },
    },
  })
  if (err) {
    error.value = apiMessage(err)
    return
  }
  items.value = (data?.data?.items ?? []) as AdminCommentItem[]
  total.value = data?.data?.total ?? 0
}

function switchTab(key: TabKey) {
  if (status.value === key) return
  status.value = key
  page.value = 1
  replying.value = null
  load()
}

function turnPage(delta: number) {
  const next = page.value + delta
  if (next < 1 || (next - 1) * pageSize >= total.value) return
  page.value = next
  load()
}

async function setStatus(row: AdminCommentItem, next: CommentStatus) {
  error.value = ''
  if (row.kind === 'reply') {
    const { error: err } = await api.PATCH('/api/v1/admin/replies/{reply_id}', {
      params: { path: { reply_id: row.id ?? 0 } },
      body: { status: next },
    })
    if (err) {
      error.value = apiMessage(err)
      return
    }
  } else {
    const { error: err } = await api.PATCH('/api/v1/admin/comments/{comment_id}', {
      params: { path: { comment_id: row.id ?? 0 } },
      body: { status: next },
    })
    if (err) {
      error.value = apiMessage(err)
      return
    }
  }
  await load()
}

async function remove(row: AdminCommentItem) {
  if (!window.confirm('确认删除这条内容？删除后不可恢复。')) return
  error.value = ''
  if (row.kind === 'reply') {
    const { error: err } = await api.DELETE('/api/v1/admin/replies/{reply_id}', {
      params: { path: { reply_id: row.id ?? 0 } },
    })
    if (err) {
      error.value = apiMessage(err)
      return
    }
  } else {
    const { error: err } = await api.DELETE('/api/v1/admin/comments/{comment_id}', {
      params: { path: { comment_id: row.id ?? 0 } },
    })
    if (err) {
      error.value = apiMessage(err)
      return
    }
  }
  await load()
}

function startReply(row: AdminCommentItem) {
  replying.value = row
  replyContent.value = ''
}

function cancelReply() {
  replying.value = null
  replyContent.value = ''
}

async function submitReply() {
  if (!replying.value || !replyContent.value.trim()) return
  replySubmitting.value = true
  error.value = ''
  const { error: err } = await api.POST(
    '/api/v1/admin/comments/{comment_id}/replies',
    {
      params: { path: { comment_id: replying.value.comment_id ?? replying.value.id ?? 0 } },
      body: {
        content: replyContent.value.trim(),
        parent_reply_id:
          replying.value.kind === 'reply' ? (replying.value.id ?? null) : null,
        nickname: null,
        email: null,
        website: null,
      },
    },
  )
  replySubmitting.value = false
  if (err) {
    error.value = apiMessage(err)
    return
  }
  cancelReply()
  await load()
}

function targetText(row: AdminCommentItem) {
  const label = TARGET_LABEL[row.target_type ?? ''] ?? row.target_type ?? '未知'
  return `${label}：${row.target_title ?? '（内容已删除）'}`
}

function replyTargetText(row: AdminCommentItem) {
  if (row.kind === 'reply') {
    return row.reply_to_nickname
      ? `回复 @${row.reply_to_nickname}`
      : `回复评论（${row.comment_nickname ?? '匿名'}）`
  }
  return '—'
}

function formatTime(value?: string | null) {
  if (!value) return ''
  return value.slice(0, 16).replace('T', ' ')
}

onMounted(load)
</script>

<template>
  <section>
    <div class="page-bar">
      <div>
        <h1>
          评论
          <Tip text="垃圾评论只在这里可见；已读/未读都会在前端公开。" />
        </h1>
      </div>
      <div class="comment-tabs">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          class="btn"
          :class="{ primary: status === tab.key }"
          @click="switchTab(tab.key)"
        >
          {{ tab.label }}
        </button>
      </div>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>

    <div v-if="replying" class="panel" style="margin-bottom: 16px">
      <p class="muted">
        回复 {{ replying.kind === 'reply' ? `@${replying.nickname}` : replying.nickname }}：
        {{ replying.content }}
      </p>
      <div class="field">
        <label>回复内容（以主人身份发布，自动已读）</label>
        <textarea v-model="replyContent" rows="3" placeholder="写下回复" />
      </div>
      <div class="comment-tabs">
        <button class="btn primary" type="button" :disabled="replySubmitting" @click="submitReply">
          {{ replySubmitting ? '发送中…' : '发送回复' }}
        </button>
        <button class="btn" type="button" @click="cancelReply">取消</button>
      </div>
    </div>

    <div class="panel">
      <p v-if="items.length === 0" class="muted">这一类还没有内容。</p>
      <table v-else class="data-table">
        <thead>
          <tr>
            <th>类型</th>
            <th>昵称 / 邮箱</th>
            <th>内容</th>
            <th>评论对象</th>
            <th>回复对象</th>
            <th>时间</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in items" :key="`${row.kind}-${row.id}`">
            <td>
              <span class="tag">{{ row.kind === 'reply' ? '回复' : '评论' }}</span>
              <span class="muted">{{ STATUS_LABEL[row.status ?? ''] ?? row.status }}</span>
            </td>
            <td>
              <div>{{ row.nickname }}</div>
              <div class="muted">{{ row.email }}</div>
            </td>
            <td class="comment-cell">{{ row.content }}</td>
            <td class="muted">{{ targetText(row) }}</td>
            <td class="muted">{{ replyTargetText(row) }}</td>
            <td class="muted">{{ formatTime(row.created_at) }}</td>
            <td class="row-actions">
              <template v-if="status === 'unread'">
                <button class="btn" type="button" @click="startReply(row)">回复</button>
                <button class="btn danger" type="button" @click="remove(row)">删除</button>
                <button class="btn" type="button" @click="setStatus(row, 'spam')">标记垃圾</button>
                <button class="btn" type="button" @click="setStatus(row, 'read')">标记已读</button>
              </template>
              <template v-else-if="status === 'all'">
                <button class="btn" type="button" @click="startReply(row)">回复</button>
                <button class="btn danger" type="button" @click="remove(row)">删除</button>
                <button class="btn" type="button" @click="setStatus(row, 'spam')">标记垃圾</button>
                <button class="btn" type="button" @click="setStatus(row, 'unread')">标记未读</button>
              </template>
              <template v-else>
                <button class="btn danger" type="button" @click="remove(row)">删除</button>
                <button class="btn" type="button" @click="setStatus(row, 'read')">标记已读</button>
                <button class="btn" type="button" @click="setStatus(row, 'unread')">标记未读</button>
              </template>
            </td>
          </tr>
        </tbody>
      </table>

      <div v-if="total > pageSize" class="pager">
        <button class="btn" type="button" :disabled="page === 1" @click="turnPage(-1)">上一页</button>
        <span class="muted">{{ page }} / {{ Math.ceil(total / pageSize) }}（共 {{ total }} 条）</span>
        <button
          class="btn"
          type="button"
          :disabled="page * pageSize >= total"
          @click="turnPage(1)"
        >
          下一页
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.comment-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.tag {
  display: inline-block;
  margin-right: 6px;
  padding: 1px 6px;
  border-radius: 6px;
  background: rgba(63, 155, 133, 0.16);
  color: var(--brand-strong);
  font-size: 11px;
}

.comment-cell {
  max-width: 280px;
  white-space: pre-wrap;
  word-break: break-word;
}

.row-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.pager {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
}
</style>
