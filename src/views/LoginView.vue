<script setup lang="ts">
import { computed, onMounted, ref, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { api } from '@/api/client'
import type { components } from '@/api/schema'
import { useAuthStore } from '@/stores/auth'

type SiteConfig = components['schemas']['SiteConfig']
type OwnerInfo = components['schemas']['OwnerInfo']

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const email = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)

const config = ref<SiteConfig | null>(null)

const adminTitle = computed(() => config.value?.site?.admin_title || 'Bilin 管理后台')
const logoUrl = computed(() => config.value?.site?.logo_url || '')
const owner = computed<OwnerInfo | null>(() => {
  const value = config.value?.owner
  if (!value || typeof value !== 'object') return null
  return value as OwnerInfo
})
const ownerBg = computed(() => config.value?.login_backgrounds?.owner || '')

const pageStyle = computed(() => {
  if (!ownerBg.value) return {}
  return {
    backgroundImage: `linear-gradient(rgba(24, 68, 58, 0.62), rgba(24, 68, 58, 0.8)), url(${ownerBg.value})`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  }
})

const resetUrl = computed(() => {
  const configured = (import.meta.env.VITE_FRONTEND_URL as string | undefined)?.replace(/\/$/, '')
  if (configured) return `${configured}/reset-password`
  const { protocol, hostname, port } = window.location
  if (port === '5174') return `${protocol}//${hostname}:5173/reset-password`
  if (hostname.startsWith('admin.')) return `${protocol}//${hostname.slice(6)}/reset-password`
  return '/reset-password'
})

watchEffect(() => {
  document.title = `${adminTitle.value} · 登录`
})

watchEffect(() => {
  const href = config.value?.site?.icon_url || logoUrl.value
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (!href) {
    link?.remove()
    return
  }
  if (!link) {
    link = document.createElement('link')
    link.rel = 'icon'
    document.head.appendChild(link)
  }
  link.href = href
})

onMounted(async () => {
  try {
    const { data } = await api.GET('/api/v1/site/config')
    if (data?.data) config.value = data.data
  } catch {
    // 站点配置不可用时沿用默认视觉，不阻断登录
  }
})

async function submit() {
  error.value = ''
  loading.value = true
  try {
    await auth.login(email.value.trim(), password.value)
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
    await router.replace(redirect)
  } catch (err) {
    error.value = err instanceof Error ? err.message : '登录失败'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-page" :style="pageStyle">
    <form class="login-card" @submit.prevent="submit">
      <div class="identity">
        <span class="avatar">
          <img v-if="owner?.avatar_url" :src="owner.avatar_url" alt="主人头像" />
          <img v-else-if="logoUrl" :src="logoUrl" alt="站点 Logo" class="logo-image" />
          <span v-else>B</span>
        </span>
        <div class="identity-text">
          <h1>{{ adminTitle }}</h1>
          <p class="hint">
            {{ owner?.nickname ? `欢迎回来，${owner.nickname}` : '仅主人账号可登录，游客账号无效。' }}
          </p>
        </div>
      </div>

      <label>
        <span>邮箱</span>
        <input v-model="email" type="email" autocomplete="username" required />
      </label>
      <label>
        <span>密码</span>
        <input v-model="password" type="password" autocomplete="current-password" required />
      </label>

      <p v-if="error" class="error">{{ error }}</p>

      <button type="submit" :disabled="loading">{{ loading ? '登录中…' : '登录' }}</button>

      <div class="login-footer">
        <a :href="resetUrl">忘记密码？前往前台重置</a>
      </div>
    </form>
  </div>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  background-color: var(--brand);
  background-image: radial-gradient(circle at 25% 15%, #5bb39d, #2f7d6a 62%);
  padding: 24px;
}

.login-card {
  width: min(380px, 100%);
  background: #fff;
  border: 1px solid rgba(255, 255, 255, 0.6);
  border-radius: 16px;
  padding: 32px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  color: var(--text);
  box-shadow: 0 24px 64px rgba(16, 45, 38, 0.32);
}

.identity {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.avatar {
  width: 46px;
  height: 46px;
  flex: none;
  border-radius: 50%;
  overflow: hidden;
  background: var(--brand);
  color: #fff;
  display: grid;
  place-items: center;
  font-size: 18px;
  font-weight: 700;
}

.avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.avatar .logo-image {
  object-fit: contain;
  padding: 6px;
  background: #fff;
}

.identity-text {
  min-width: 0;
}

h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  word-break: break-word;
}

.hint {
  margin: 4px 0 0;
  color: var(--muted);
  font-size: 13px;
}

label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  color: var(--muted-strong);
}

input {
  height: 40px;
  border-radius: 8px;
  border: 1px solid var(--border-strong);
  background: #fff;
  color: var(--text);
  padding: 0 12px;
  font-size: 14px;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

input:focus {
  border-color: var(--brand);
  box-shadow: 0 0 0 3px var(--brand-soft);
}

button {
  height: 42px;
  margin-top: 4px;
  border: none;
  border-radius: 8px;
  background: var(--brand);
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease;
}

button:hover {
  background: var(--brand-strong);
}

button:disabled {
  opacity: 0.6;
  cursor: default;
}

.error {
  margin: 0;
  color: var(--danger);
  font-size: 13px;
}

.login-footer {
  display: flex;
  justify-content: flex-end;
  font-size: 12px;
}

.login-footer a {
  color: var(--brand-strong);
  text-decoration: none;
}

.login-footer a:hover {
  text-decoration: underline;
}

@media (max-width: 480px) {
  .login-page {
    padding: 16px;
  }

  .login-card {
    padding: 22px;
  }
}
</style>
