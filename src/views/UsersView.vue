<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'

import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'
import ImageUrlInput from '@/components/ImageUrlInput.vue'
import Tip from '@/components/Tip.vue'

type AdminUser = components['schemas']['AdminUser']

const tabs = [
  { key: 'approved', label: '已审核' },
  { key: 'pending', label: '未审核' },
] as const

type TabKey = (typeof tabs)[number]['key']
type UserStatus = 'pending' | 'approved' | 'rejected' | 'disabled'

const items = ref<AdminUser[]>([])
const total = ref(0)
const tab = ref<TabKey>('approved')
const keyword = ref('')
const error = ref('')
const loading = ref(false)
const saving = ref(false)
const modalOpen = ref(false)
const editingId = ref<number | null>(null)

const form = reactive({
  nickname: '',
  email: '',
  bio: '',
  homepage: '',
  status: 'approved' as UserStatus,
  avatar_hash: '',
  avatar_url: '',
})

function statusLabel(status?: string | null) {
  return (
    {
      pending: '待审核',
      approved: '已审核',
      rejected: '已拒绝',
      disabled: '已停用',
    }[status ?? ''] ?? status
  )
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const { data, error: err } = await api.GET('/api/v1/admin/users', {
      params: {
        query: {
          tab: tab.value,
          q: keyword.value.trim() || undefined,
          page_size: 100,
        },
      },
    })
    if (err) throw new Error(apiMessage(err))
    items.value = (data?.data?.items ?? []) as AdminUser[]
    total.value = data?.data?.total ?? 0
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '加载失败'
  } finally {
    loading.value = false
  }
}

function switchTab(key: TabKey) {
  tab.value = key
  load()
}

function openEdit(user: AdminUser) {
  editingId.value = user.id ?? null
  Object.assign(form, {
    nickname: user.nickname ?? '',
    email: user.email ?? '',
    bio: user.bio ?? '',
    homepage: user.homepage ?? '',
    status: user.status === 'disabled' ? 'disabled' : 'approved',
    avatar_hash: user.avatar_hash ?? '',
    avatar_url: user.avatar_url ?? '',
  })
  error.value = ''
  modalOpen.value = true
}

async function save() {
  if (!editingId.value) return
  if (!form.nickname.trim() || !form.email.trim()) {
    error.value = '请填写昵称与邮箱'
    return
  }
  saving.value = true
  error.value = ''
  try {
    const { error: err } = await api.PATCH('/api/v1/admin/users/{user_id}', {
      params: { path: { user_id: editingId.value } },
      body: {
        nickname: form.nickname.trim(),
        email: form.email.trim(),
        bio: form.bio.trim() || null,
        homepage: form.homepage.trim() || null,
        status: form.status,
        avatar_hash: form.avatar_hash || null,
      },
    })
    if (err) throw new Error(apiMessage(err))
    modalOpen.value = false
    await load()
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '保存失败'
  } finally {
    saving.value = false
  }
}

async function approve(user: AdminUser) {
  if (!user.id) return
  const { error: err } = await api.POST('/api/v1/admin/users/{user_id}/approve', {
    params: { path: { user_id: user.id } },
  })
  if (err) {
    error.value = apiMessage(err)
    return
  }
  await load()
}

async function reject(user: AdminUser) {
  if (!user.id) return
  const { error: err } = await api.POST('/api/v1/admin/users/{user_id}/reject', {
    params: { path: { user_id: user.id } },
  })
  if (err) {
    error.value = apiMessage(err)
    return
  }
  await load()
}

async function remove(user: AdminUser) {
  if (!user.id || !window.confirm(`确认删除用户「${user.nickname}」？`)) return
  const { error: err } = await api.DELETE('/api/v1/admin/users/{user_id}', {
    params: { path: { user_id: user.id } },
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
          用户
          <Tip text="游客注册后处于待审核状态，通过后才能上传头像；主人账号不可删除。" />
        </h1>
      </div>
      <div>
        <input
          v-model="keyword"
          class="user-search"
          placeholder="搜索昵称 / 邮箱"
          @keyup.enter="load"
        />
        <button class="btn" type="button" @click="load">搜索</button>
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
        @click="switchTab(item.key)"
      >
        {{ item.label }}
      </button>
      <span class="tab-total">共 {{ total }} 人</span>
    </div>

    <div class="panel">
      <p v-if="loading" class="muted">加载中…</p>
      <p v-else-if="items.length === 0" class="muted">这一栏还没有用户。</p>
      <table v-else class="data-table">
        <thead>
          <tr>
            <th>头像</th>
            <th>昵称 / 邮箱</th>
            <th>介绍</th>
            <th>主页</th>
            <th>状态</th>
            <th>注册时间</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="user in items" :key="user.id">
            <td>
              <img v-if="user.avatar_url" :src="user.avatar_url" alt="" class="user-avatar" />
              <span v-else class="user-avatar empty">
                {{ (user.nickname ?? '客').slice(0, 1) }}
              </span>
            </td>
            <td>
              <strong>{{ user.nickname }}</strong>
              <p class="muted" style="margin: 2px 0 0">{{ user.email }}</p>
            </td>
            <td class="muted">{{ user.bio || '—' }}</td>
            <td>
              <a v-if="user.homepage" :href="user.homepage" target="_blank" rel="noreferrer">
                {{ user.homepage }}
              </a>
              <span v-else class="muted">—</span>
            </td>
            <td>{{ statusLabel(user.status) }}</td>
            <td class="muted">{{ user.created_at?.slice(0, 10) }}</td>
            <td>
              <template v-if="tab === 'pending'">
                <button class="btn" type="button" @click="approve(user)">通过</button>
                <button class="btn danger" type="button" @click="reject(user)">拒绝</button>
              </template>
              <template v-else>
                <button class="btn" type="button" @click="openEdit(user)">编辑</button>
                <button class="btn danger" type="button" @click="remove(user)">删除</button>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="modalOpen" class="modal-backdrop">
      <form class="modal-card" @submit.prevent="save">
        <div class="modal-head">
          <h2>编辑用户</h2>
          <button class="btn" type="button" @click="modalOpen = false">关闭</button>
        </div>

        <div class="field-row">
          <div class="field">
            <label>昵称</label>
            <input v-model="form.nickname" />
          </div>
          <div class="field">
            <label>状态</label>
            <select v-model="form.status">
              <option value="approved">已审核</option>
              <option value="disabled">已停用</option>
            </select>
          </div>
        </div>

        <div class="field">
          <label>邮箱</label>
          <input v-model="form.email" type="email" />
        </div>

        <div class="field">
          <label>个人主页</label>
          <input v-model="form.homepage" placeholder="https://example.com" />
        </div>

        <div class="field">
          <label>个人介绍</label>
          <textarea v-model="form.bio" rows="3" />
        </div>

        <div class="field">
          <label>头像</label>
          <div class="avatar-edit-row">
            <img v-if="form.avatar_url" :src="form.avatar_url" alt="头像预览" class="edit-avatar" />
            <span v-else class="edit-avatar empty">
              {{ (form.nickname || '客').slice(0, 1) }}
            </span>
            <button
              v-if="form.avatar_url"
              class="btn danger"
              type="button"
              @click="((form.avatar_hash = ''), (form.avatar_url = ''))"
            >
              清除
            </button>
          </div>
          <ImageUrlInput
            label="使用 URL 头像"
            placeholder="粘贴图床头像图片 URL"
            @apply="((form.avatar_hash = $event), (form.avatar_url = $event))"
          />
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
.user-search {
  width: 200px;
  margin-right: 8px;
}

.tab-bar {
  display: flex;
  align-items: center;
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

.tab-total {
  margin-left: auto;
  color: var(--muted);
  font-size: 12px;
}

.user-avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  object-fit: cover;
}

.user-avatar.empty {
  display: grid;
  place-items: center;
  background: rgba(47, 125, 106, 0.12);
  color: var(--brand-strong);
  font-size: 13px;
}

.avatar-edit-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}

.edit-avatar {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  object-fit: cover;
  border: 1px solid var(--border-strong);
}

.edit-avatar.empty {
  display: grid;
  place-items: center;
  background: rgba(47, 125, 106, 0.12);
  color: var(--brand-strong);
  font-size: 18px;
}
</style>
