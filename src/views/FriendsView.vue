<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'

import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import { uploadImage } from '@/api/upload'
import type { components } from '@/api/schema'

type AdminFriend = components['schemas']['AdminFriend']

const tabs = [
  { key: 'applying', label: '待审核' },
  { key: 'active', label: '在用' },
  { key: 'disabled', label: '停用' },
  { key: 'rejected', label: '已拒绝' },
] as const

type TabKey = (typeof tabs)[number]['key']
type FriendStatus = 'applying' | 'active' | 'disabled' | 'rejected'

const items = ref<AdminFriend[]>([])
const tab = ref<TabKey>('applying')
const error = ref('')
const loading = ref(false)
const saving = ref(false)
const uploading = ref(false)
const modalOpen = ref(false)
const editingId = ref<number | null>(null)
const preview = ref('')

const form = reactive({
  nickname: '',
  url: '',
  avatar_url: '',
  avatar_hash: '',
  description: '',
  email: '',
  status: 'active' as FriendStatus,
})

const filtered = computed(() => items.value.filter((item) => item.status === tab.value))

function countOf(key: TabKey) {
  return items.value.filter((item) => item.status === key).length
}

function statusLabel(status?: string | null) {
  return (
    {
      applying: '待审核',
      active: '在用',
      disabled: '停用',
      rejected: '已拒绝',
    }[status ?? ''] ?? status
  )
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const { data, error: err } = await api.GET('/api/v1/admin/friends', {
      params: { query: { status: 'all' } },
    })
    if (err) throw new Error(apiMessage(err))
    items.value = (data?.data?.items ?? []) as AdminFriend[]
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '加载失败'
  } finally {
    loading.value = false
  }
}

function openCreate() {
  editingId.value = null
  Object.assign(form, {
    nickname: '',
    url: '',
    avatar_url: '',
    avatar_hash: '',
    description: '',
    email: '',
    status: 'active',
  })
  preview.value = ''
  error.value = ''
  modalOpen.value = true
}

function openEdit(friend: AdminFriend) {
  editingId.value = friend.id ?? null
  Object.assign(form, {
    nickname: friend.nickname ?? '',
    url: friend.url ?? '',
    avatar_url: friend.avatar_external ?? '',
    avatar_hash: friend.avatar_hash ?? '',
    description: friend.description ?? '',
    email: friend.email ?? '',
    status: friend.status ?? 'active',
  })
  preview.value = friend.avatar_url ?? ''
  error.value = ''
  modalOpen.value = true
}

async function uploadAvatar(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  uploading.value = true
  error.value = ''
  try {
    const image = await uploadImage(file, 'friend')
    form.avatar_hash = image.hash
    form.avatar_url = ''
    preview.value = image.thumb200 ?? image.url
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '上传失败'
  } finally {
    uploading.value = false
  }
}

async function save() {
  if (!form.nickname.trim() || !form.url.trim()) {
    error.value = '请填写昵称与站点地址'
    return
  }
  saving.value = true
  error.value = ''
  const body = {
    nickname: form.nickname.trim(),
    url: form.url.trim(),
    avatar_url: form.avatar_url.trim() || null,
    avatar_hash: form.avatar_hash || null,
    description: form.description.trim() || null,
    email: form.email.trim() || null,
    status: form.status,
  }
  try {
    if (editingId.value) {
      const { error: err } = await api.PATCH('/api/v1/admin/friends/{friend_id}', {
        params: { path: { friend_id: editingId.value } },
        body,
      })
      if (err) throw new Error(apiMessage(err))
    } else {
      const { error: err } = await api.POST('/api/v1/admin/friends', { body })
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

async function approve(friend: AdminFriend) {
  if (!friend.id) return
  const { error: err } = await api.POST('/api/v1/admin/friends/{friend_id}/approve', {
    params: { path: { friend_id: friend.id } },
  })
  if (err) {
    error.value = apiMessage(err)
    return
  }
  await load()
}

async function reject(friend: AdminFriend) {
  if (!friend.id) return
  const { error: err } = await api.POST('/api/v1/admin/friends/{friend_id}/reject', {
    params: { path: { friend_id: friend.id } },
  })
  if (err) {
    error.value = apiMessage(err)
    return
  }
  await load()
}

async function setStatus(friend: AdminFriend, status: FriendStatus) {
  if (!friend.id) return
  const { error: err } = await api.PATCH('/api/v1/admin/friends/{friend_id}', {
    params: { path: { friend_id: friend.id } },
    body: { status },
  })
  if (err) {
    error.value = apiMessage(err)
    return
  }
  await load()
}

async function remove(friend: AdminFriend) {
  if (!friend.id || !window.confirm(`确认删除友链「${friend.nickname}」？`)) return
  const { error: err } = await api.DELETE('/api/v1/admin/friends/{friend_id}', {
    params: { path: { friend_id: friend.id } },
  })
  if (err) {
    error.value = apiMessage(err)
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
        <h1>
          友链
          <Tip text="待审核的申请可通过或拒绝；停用与恢复不会删除友链卷中的头像图片。" />
        </h1>
      </div>
      <div>
        <button class="btn primary" type="button" @click="openCreate">新增友链</button>
      </div>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>

    <div class="tab-bar">
      <button
        v-for="item in tabs"
        :key="item.key"
        type="button"
        class="tab-btn"
        :class="{ active: tab === item.key }"
        @click="tab = item.key"
      >
        {{ item.label }}
        <span class="tab-count">{{ countOf(item.key) }}</span>
      </button>
    </div>

    <div class="panel">
      <p v-if="loading" class="muted">加载中…</p>
      <p v-else-if="filtered.length === 0" class="muted">这一栏还没有友链。</p>
      <table v-else class="data-table">
        <thead>
          <tr>
            <th>头像</th>
            <th>昵称 / 介绍</th>
            <th>地址</th>
            <th>邮箱</th>
            <th>状态</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="friend in filtered" :key="friend.id">
            <td>
              <img
                v-if="friend.avatar_url"
                :src="friend.avatar_url"
                alt=""
                class="friend-avatar-img"
              />
              <span v-else class="friend-avatar-empty">
                {{ (friend.nickname ?? '友').slice(0, 1) }}
              </span>
            </td>
            <td>
              <strong>{{ friend.nickname }}</strong>
              <p v-if="friend.description" class="muted" style="margin: 2px 0 0">
                {{ friend.description }}
              </p>
            </td>
            <td>
              <a :href="friend.url" target="_blank" rel="noreferrer">{{ friend.url }}</a>
            </td>
            <td class="muted">{{ friend.email || '—' }}</td>
            <td>{{ statusLabel(friend.status) }}</td>
            <td>
              <template v-if="friend.status === 'applying'">
                <button class="btn" type="button" @click="approve(friend)">通过</button>
                <button class="btn danger" type="button" @click="reject(friend)">拒绝</button>
              </template>
              <template v-else-if="friend.status === 'active'">
                <button class="btn" type="button" @click="setStatus(friend, 'disabled')">
                  停用
                </button>
                <button class="btn" type="button" @click="openEdit(friend)">编辑</button>
              </template>
              <template v-else-if="friend.status === 'disabled'">
                <button class="btn" type="button" @click="setStatus(friend, 'active')">
                  启用
                </button>
                <button class="btn" type="button" @click="openEdit(friend)">编辑</button>
              </template>
              <template v-else>
                <button class="btn" type="button" @click="setStatus(friend, 'active')">
                  启用
                </button>
                <button class="btn danger" type="button" @click="remove(friend)">删除</button>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="modalOpen" class="modal-backdrop">
      <form class="modal-card" @submit.prevent="save">
        <div class="modal-head">
          <h2>{{ editingId ? '编辑友链' : '新增友链' }}</h2>
          <button class="btn" type="button" @click="modalOpen = false">关闭</button>
        </div>

        <div class="field-row">
          <div class="field">
            <label>昵称</label>
            <input v-model="form.nickname" placeholder="站点昵称" />
          </div>
          <div class="field">
            <label>状态</label>
            <select v-model="form.status">
              <option value="active">在用</option>
              <option value="disabled">停用</option>
              <option value="rejected">已拒绝</option>
              <option value="applying">待审核</option>
            </select>
          </div>
        </div>

        <div class="field">
          <label>站点地址</label>
          <input v-model="form.url" placeholder="https://example.com" />
        </div>

        <div class="field-row">
          <div class="field">
            <label>邮箱（可选）</label>
            <input v-model="form.email" placeholder="you@example.com" />
          </div>
          <div class="field">
            <label>外部头像地址（可选）</label>
            <input v-model="form.avatar_url" placeholder="https://example.com/a.png" />
          </div>
        </div>

        <div class="field">
          <label>介绍（可选）</label>
          <textarea v-model="form.description" rows="3" />
        </div>

        <div class="field">
          <label>
            头像上传（可选）
            <Tip text="上传的头像会归档到系统相册「友链卷」。" />
          </label>
          <div class="avatar-row">
            <img v-if="preview" :src="preview" alt="" class="friend-avatar-lg" />
            <span v-else class="friend-avatar-lg empty">未上传</span>
            <label class="btn">
              {{ uploading ? '上传中…' : '上传头像' }}
              <input type="file" accept="image/*" hidden @change="uploadAvatar" />
            </label>
            <button
              v-if="form.avatar_hash"
              class="btn danger"
              type="button"
              @click="((form.avatar_hash = ''), (preview = ''))"
            >
              清除上传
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
.tab-bar {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.tab-btn {
  padding: 6px 14px;
  border-radius: 999px;
  border: 1px solid var(--border-strong);
  background: transparent;
  color: var(--muted);
  font-size: 13px;
  cursor: pointer;
}

.tab-btn.active {
  border-color: rgba(47, 125, 106, 0.6);
  color: var(--text);
  background: rgba(47, 125, 106, 0.12);
}

.tab-count {
  margin-left: 6px;
  color: var(--muted);
  font-size: 11px;
}

.friend-avatar-img {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  object-fit: cover;
}

.friend-avatar-empty {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgba(183, 121, 31, 0.12);
  color: var(--warning);
  font-size: 13px;
}

.avatar-row {
  display: flex;
  align-items: flex-end;
  gap: 12px;
}

.friend-avatar-lg {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  object-fit: cover;
  border: 1px solid var(--border-strong);
}

.friend-avatar-lg.empty {
  display: grid;
  place-items: center;
  color: var(--muted);
  font-size: 12px;
}
</style>
