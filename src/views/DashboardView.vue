<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'

type DashboardSummary = components['schemas']['DashboardSummary']

const summary = ref<DashboardSummary | null>(null)
const loading = ref(false)
const error = ref('')

const counts = computed(() => summary.value?.counts)
const pending = computed(() => summary.value?.pending)
const visits = computed(() => summary.value?.visits)
const home = computed(() => summary.value?.home)

const homeLabel = computed(() => {
  const current = home.value
  if (!current) return '--'
  if (current.mode === 'image') {
    return current.theme_name ? `图片首页 · ${current.theme_name}` : '图片首页（未设主题）'
  }
  return '静态首页'
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    const { data, error: failure } = await api.GET('/api/v1/admin/dashboard/summary')
    if (failure) throw new Error(apiMessage(failure))
    summary.value = (data?.data ?? null) as DashboardSummary | null
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '加载仪表盘失败'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="dashboard">
    <div class="page-bar">
      <div>
        <h1>仪表盘</h1>
      </div>
      <button class="btn" type="button" :disabled="loading" @click="load">
        {{ loading ? '刷新中…' : '刷新数据' }}
      </button>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>

    <div class="grid">
      <article class="card">
        <span class="label">随笔</span>
        <strong class="value">{{ counts?.blogs ?? '--' }}</strong>
        <div class="actions">
          <RouterLink class="btn" to="/blogs/new">新建</RouterLink>
          <RouterLink class="btn primary" to="/blogs">管理</RouterLink>
        </div>
      </article>

      <article class="card">
        <span class="label">相册</span>
        <strong class="value">{{ counts?.albums ?? '--' }}</strong>
        <div class="actions">
          <RouterLink class="btn" to="/albums">新建</RouterLink>
          <RouterLink class="btn primary" to="/albums">管理</RouterLink>
        </div>
      </article>

      <article class="card">
        <span class="label">说说</span>
        <strong class="value">{{ counts?.shuoshuo ?? '--' }}</strong>
        <div class="actions">
          <RouterLink class="btn primary" to="/shuoshuo">管理</RouterLink>
        </div>
      </article>

      <article class="card">
        <span class="label">收藏</span>
        <strong class="value">{{ counts?.collections ?? '--' }}</strong>
        <div class="actions">
          <RouterLink class="btn primary" to="/collections">管理</RouterLink>
        </div>
      </article>

      <article class="card">
        <span class="label">站点</span>
        <strong class="value">{{ counts?.sites ?? '--' }}</strong>
        <div class="actions">
          <RouterLink class="btn primary" to="/sites">管理</RouterLink>
        </div>
      </article>

      <article class="card">
        <span class="label">图床</span>
        <span v-if="(pending?.images ?? 0) > 0" class="dot-badge">{{ pending?.images }}</span>
        <strong class="value">{{ counts?.images ?? '--' }}</strong>
        <div class="actions">
          <RouterLink class="btn primary" to="/images">查看处理</RouterLink>
        </div>
      </article>

      <article class="card">
        <span class="label">游戏</span>
        <strong class="value">{{ counts?.games ?? '--' }}</strong>
        <div class="actions">
          <RouterLink class="btn" to="/games/new">新建</RouterLink>
          <RouterLink class="btn primary" to="/games">管理</RouterLink>
        </div>
      </article>

      <article class="card">
        <span class="label">足迹</span>
        <strong class="value">{{ counts?.footprints ?? '--' }}</strong>
        <div class="actions">
          <RouterLink class="btn" to="/footprints/new">新建</RouterLink>
          <RouterLink class="btn primary" to="/footprints">管理</RouterLink>
        </div>
      </article>

      <article class="card">
        <span class="label">页面</span>
        <strong class="value">{{ counts?.pages ?? '--' }}</strong>
        <div class="actions">
          <RouterLink class="btn" to="/pages">新建</RouterLink>
          <RouterLink class="btn primary" to="/pages">管理</RouterLink>
        </div>
      </article>

      <article class="card">
        <span class="label">评论</span>
        <span
          v-if="(pending?.comments ?? 0) > 0"
          class="dot-badge"
          :title="`${pending?.comments} 条未读评论/回复`"
        >
          {{ pending?.comments }}
        </span>
        <strong class="value">{{ counts?.comments ?? '--' }}</strong>
        <div class="actions">
          <RouterLink class="btn primary" to="/comments">管理</RouterLink>
        </div>
      </article>

      <article class="card">
        <span class="label">友链</span>
        <span v-if="(pending?.friends ?? 0) > 0" class="dot-badge">{{ pending?.friends }}</span>
        <strong class="value">{{ counts?.friends ?? '--' }}</strong>
        <div class="actions">
          <RouterLink class="btn" to="/friends">新建</RouterLink>
          <RouterLink class="btn primary" to="/friends">管理</RouterLink>
        </div>
      </article>

      <article class="card">
        <span class="label">用户</span>
        <span
          v-if="(pending?.users ?? 0) > 0"
          class="dot-badge"
          :title="`${pending?.users} 位待审核用户`"
        >
          {{ pending?.users }}
        </span>
        <strong class="value">{{ counts?.users ?? '--' }}</strong>
        <div class="actions">
          <RouterLink class="btn primary" to="/users">管理</RouterLink>
        </div>
      </article>

      <article class="card">
        <span class="label">设定</span>
        <strong class="value small">系统配置</strong>
        <div class="actions">
          <RouterLink class="btn primary" to="/settings">设定</RouterLink>
        </div>
      </article>

      <article class="card wide">
        <span class="label">首页</span>
        <strong class="value small">{{ homeLabel }}</strong>
        <div class="actions">
          <RouterLink class="btn primary" to="/home">查看</RouterLink>
        </div>
      </article>

      <article class="card">
        <span class="label">当前访客</span>
        <strong class="value">{{ visits?.current_online ?? '--' }}</strong>
        <div class="actions">
          <RouterLink class="btn primary" to="/stats">查看</RouterLink>
        </div>
      </article>

      <article class="card">
        <span class="label">今日访客</span>
        <strong class="value">{{ visits?.today_uv ?? '--' }}</strong>
        <span class="hint">PV {{ visits?.today_pv ?? 0 }} · IP {{ visits?.today_ip_uv ?? 0 }}</span>
        <div class="actions">
          <RouterLink class="btn primary" to="/stats">查看</RouterLink>
        </div>
      </article>

      <article class="card">
        <span class="label">今日最多同时在线</span>
        <strong class="value">{{ visits?.today_peak_online ?? '--' }}</strong>
        <div class="actions">
          <RouterLink class="btn primary" to="/stats">查看</RouterLink>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.dashboard {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
}

.card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 18px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: #ffffff;
}

.card.wide {
  grid-column: span 2;
}

.card:hover {
  border-color: rgba(63, 155, 133, 0.45);
}

.label {
  color: var(--muted);
  font-size: 13px;
}

.value {
  font-size: 26px;
  font-weight: 600;
  line-height: 1.2;
}

.value.small {
  font-size: 18px;
}

.hint {
  color: var(--muted);
  font-size: 12px;
}

.actions {
  display: flex;
  gap: 8px;
  margin-top: auto;
  padding-top: 4px;
}

.actions .btn {
  padding: 5px 10px;
  font-size: 12px;
}

.dot-badge {
  position: absolute;
  top: 12px;
  right: 12px;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--danger);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  display: grid;
  place-items: center;
}
</style>
