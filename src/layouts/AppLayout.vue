<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { api } from '@/api/client'
import type { components } from '@/api/schema'
import NavIcon from '@/components/icons/NavIcon.vue'
import { useAuthStore } from '@/stores/auth'

type SiteConfig = components['schemas']['SiteConfig']

type MenuChild = { label: string; path: string }
type MenuItem = {
  name: string
  label: string
  icon: string
  path?: string
  children?: MenuChild[]
}

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const collapsed = ref(false)
const siteConfig = ref<SiteConfig | null>(null)

const adminTitle = computed(() => siteConfig.value?.site?.admin_title || 'Bilin')
const logoUrl = computed(() => siteConfig.value?.site?.logo_url || '')

function formatVersion(value?: string | null) {
  const text = value?.trim()
  if (!text) return '未知'
  return /^v/i.test(text) ? text : `v${text}`
}

const versionLabel = computed(
  () => `后台 ${formatVersion(__APP_VERSION__)} · API ${formatVersion(siteConfig.value?.api_version)}`,
)

async function loadSiteConfig() {
  try {
    const { data } = await api.GET('/api/v1/site/config')
    if (data?.data) siteConfig.value = data.data
  } catch {
    // 保留默认品牌信息
  }
}

onMounted(() => {
  window.addEventListener('bilin:site-config', loadSiteConfig)
  void loadSiteConfig()
})

onBeforeUnmount(() => {
  window.removeEventListener('bilin:site-config', loadSiteConfig)
})

const menus: MenuItem[] = [
  { name: 'dashboard', label: '仪表盘', icon: 'dashboard', path: '/' },
  { name: 'shuoshuo', label: '说说', icon: 'shuoshuo', path: '/shuoshuo' },
  {
    name: 'blogs',
    label: '随笔',
    icon: 'blog',
    children: [
      { label: '新建随笔', path: '/blogs/new' },
      { label: '随笔管理', path: '/blogs' },
      { label: '新建分类', path: '/blog-categories/new' },
      { label: '分类管理', path: '/blog-categories' },
    ],
  },
  {
    name: 'albums',
    label: '相册',
    icon: 'album',
    children: [
      { label: '新建卷', path: '/albums/volumes/new' },
      { label: '卷管理', path: '/albums/volumes' },
      { label: '新建相册', path: '/albums/new' },
      { label: '相册管理', path: '/albums' },
    ],
  },
  { name: 'images', label: '图床', icon: 'image', path: '/images' },
  {
    name: 'games',
    label: '游戏',
    icon: 'game',
    children: [
      { label: '新增', path: '/games/new' },
      { label: '管理', path: '/games' },
    ],
  },
  {
    name: 'footprints',
    label: '足迹',
    icon: 'footprint',
    children: [
      { label: '新增足迹', path: '/footprints/new' },
      { label: '足迹管理', path: '/footprints' },
      { label: '新增行程', path: '/trips/new' },
      { label: '行程管理', path: '/trips' },
    ],
  },
  {
    name: 'pages',
    label: '页面',
    icon: 'page',
    children: [
      { label: '页面管理', path: '/pages' },
      { label: '新建页面', path: '/pages/new' },
    ],
  },
  { name: 'collections', label: '收藏', icon: 'collection', path: '/collections' },
  { name: 'sites', label: '站点', icon: 'site', path: '/sites' },
  { name: 'comments', label: '评论', icon: 'comment', path: '/comments' },
  { name: 'friends', label: '友链', icon: 'friend', path: '/friends' },
  { name: 'users', label: '用户', icon: 'user', path: '/users' },
  { name: 'stats', label: '数据', icon: 'stats', path: '/stats' },
  { name: 'system', label: '系统与备份', icon: 'system', path: '/system' },
  {
    name: 'home',
    label: '首页设置',
    icon: 'home',
    children: [
      { label: '首页设置', path: '/home' },
      { label: '静态首页', path: '/home/static' },
      { label: '动态首页', path: '/home/dynamic' },
    ],
  },
  { name: 'settings', label: '设定', icon: 'settings', path: '/settings' },
]

const exactOnly = new Set(['/home', '/home/static', '/home/dynamic'])

function isChildActive(path: string) {
  if (route.path === path) return true
  if (exactOnly.has(path) || path.endsWith('/new')) return false
  if (!route.path.startsWith(`${path}/`)) return false
  if (route.path.includes('/new')) return false
  if (path === '/albums' && route.path.startsWith('/albums/volumes')) return false
  return true
}

function isGroupActive(item: MenuItem) {
  return Boolean(item.children?.some((child) => isChildActive(child.path)))
}

function isItemActive(item: MenuItem) {
  if (item.children) return isGroupActive(item)
  if (!item.path) return false
  if (item.path === '/') return route.path === '/'
  return route.path === item.path || route.path.startsWith(`${item.path}/`)
}

const openGroups = reactive(new Set<string>())

function toggleGroup(item: MenuItem) {
  if (collapsed.value) {
    collapsed.value = false
    openGroups.add(item.name)
    return
  }
  if (openGroups.has(item.name)) openGroups.delete(item.name)
  else openGroups.add(item.name)
}

watch(
  () => route.path,
  () => {
    for (const item of menus) {
      if (item.children && isGroupActive(item)) openGroups.add(item.name)
    }
  },
  { immediate: true },
)

const currentTitle = computed(() => (route.meta.title as string | undefined) ?? '仪表盘')

watchEffect(() => {
  document.title = `${currentTitle.value} · ${adminTitle.value}`
})

watchEffect(() => {
  const href = siteConfig.value?.site?.icon_url || logoUrl.value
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

async function logout() {
  await auth.logout()
  await router.replace({ name: 'login' })
}
</script>

<template>
  <div class="admin-shell" :class="{ collapsed }">
    <aside class="sidebar">
      <div class="brand" :title="adminTitle">
        <img v-if="logoUrl" :src="logoUrl" alt="站点 Logo" class="brand-logo" />
        <span v-else class="brand-mark">B</span>
        <span v-if="!collapsed" class="brand-text">{{ adminTitle }}</span>
      </div>

      <div class="owner-card" :class="{ mini: collapsed }">
        <span class="avatar">
          <img v-if="auth.user?.avatar_url" :src="auth.user.avatar_url" :alt="auth.user?.nickname ?? 'avatar'" />
          <span v-else>{{ auth.user?.nickname?.slice(0, 1) ?? 'B' }}</span>
        </span>
        <span v-if="!collapsed" class="owner-meta">
          <strong>{{ auth.user?.nickname ?? '未登录' }}</strong>
          <small>站长</small>
        </span>
      </div>

      <nav class="menu">
        <template v-for="item in menus" :key="item.name">
          <button
            v-if="item.children"
            class="menu-item group-toggle"
            type="button"
            :class="{ active: isItemActive(item), open: openGroups.has(item.name) }"
            :title="collapsed ? item.label : undefined"
            @click="toggleGroup(item)"
          >
            <NavIcon :name="item.icon" />
            <template v-if="!collapsed">
              <span class="menu-label">{{ item.label }}</span>
              <svg class="chevron" :class="{ open: openGroups.has(item.name) }" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </template>
          </button>
          <RouterLink
            v-else
            :to="item.path ?? '/'"
            class="menu-item"
            :class="{ active: isItemActive(item) }"
            :title="collapsed ? item.label : undefined"
          >
            <NavIcon :name="item.icon" />
            <span v-if="!collapsed" class="menu-label">{{ item.label }}</span>
          </RouterLink>

          <div v-if="item.children && !collapsed && openGroups.has(item.name)" class="submenu">
            <RouterLink
              v-for="child in item.children"
              :key="child.path"
              :to="child.path"
              class="submenu-item"
              :class="{ active: isChildActive(child.path) }"
            >
              <span class="submenu-dot" />
              {{ child.label }}
            </RouterLink>
          </div>
        </template>
      </nav>

      <button class="collapse-btn" type="button" @click="collapsed = !collapsed">
        {{ collapsed ? '»' : '«' }}
      </button>
    </aside>

    <div class="main">
      <header class="topbar">
        <h2>{{ currentTitle }}</h2>
        <div class="topbar-actions">
          <span class="version-info" aria-label="版本信息">{{ versionLabel }}</span>
          <div class="owner">
            <span class="avatar small">
              <img v-if="auth.user?.avatar_url" :src="auth.user.avatar_url" alt="avatar" />
              <span v-else>{{ auth.user?.nickname?.slice(0, 1) ?? 'B' }}</span>
            </span>
            <span class="nickname">{{ auth.user?.nickname ?? '未登录' }}</span>
            <button class="logout" type="button" @click="logout">退出</button>
          </div>
        </div>
      </header>

      <main class="content">
        <RouterView />
      </main>
    </div>
  </div>
</template>

<style scoped>
.admin-shell {
  min-height: 100vh;
  display: flex;
  background: var(--bg);
  color: var(--text);
}

.sidebar {
  width: 236px;
  display: flex;
  flex-direction: column;
  background: var(--brand);
  color: #fff;
  transition: width 0.2s ease;
  position: sticky;
  top: 0;
  height: 100vh;
  flex: none;
}

.collapsed .sidebar {
  width: 76px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 64px;
  padding: 0 18px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.16);
}

.brand-mark {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: #fff;
  color: var(--brand);
  display: grid;
  place-items: center;
  font-weight: 700;
  flex: none;
}

.brand-logo {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  object-fit: cover;
  flex: none;
  background: #fff;
}

.brand-text {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.03em;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.owner-card {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 14px 12px 4px;
  padding: 10px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.12);
  min-height: 54px;
}

.owner-card.mini {
  justify-content: center;
  padding: 8px;
  margin: 14px 10px 4px;
}

.avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.24);
  display: grid;
  place-items: center;
  font-size: 14px;
  flex: none;
  color: #fff;
}

.avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar.small {
  width: 30px;
  height: 30px;
  background: var(--brand-soft);
  color: var(--brand-strong);
}

.owner-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 1px;
}

.owner-meta strong {
  font-size: 13px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.owner-meta small {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.72);
}

.menu {
  flex: 1;
  padding: 10px 10px 16px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  overflow-y: auto;
}

.menu::-webkit-scrollbar {
  width: 6px;
}

.menu::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.22);
  border-radius: 999px;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 9px 12px;
  border-radius: 9px;
  color: rgba(255, 255, 255, 0.92);
  text-decoration: none;
  font-size: 14px;
  white-space: nowrap;
  border: 0;
  background: transparent;
  cursor: pointer;
  width: 100%;
  text-align: left;
  transition: background 0.15s ease, color 0.15s ease;
}

.menu-item:hover {
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
}

.menu-item.active {
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
  font-weight: 600;
}

.menu-item.open:not(.active) {
  color: #fff;
  background: transparent;
}

.menu-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.chevron {
  width: 15px;
  height: 15px;
  flex: none;
  transition: transform 0.2s ease;
  opacity: 0.8;
}

.chevron.open {
  transform: rotate(180deg);
}

.submenu {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 2px 0 6px 22px;
  padding-left: 12px;
  border-left: 1px solid rgba(255, 255, 255, 0.28);
}

.submenu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 10px;
  border-radius: 8px;
  color: rgba(255, 255, 255, 0.9);
  font-size: 14px;
  line-height: 1.6;
  text-decoration: none;
  transition: background 0.15s ease, color 0.15s ease;
}

.submenu-item:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.submenu-item.active {
  background: #fff;
  color: var(--brand-strong);
  font-weight: 600;
}

.submenu-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.75;
  flex: none;
}

.collapse-btn {
  height: 36px;
  margin: 8px 10px 14px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
  cursor: pointer;
  transition: background 0.15s ease;
}

.collapse-btn:hover {
  background: rgba(255, 255, 255, 0.18);
}

.main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.topbar {
  height: 64px;
  padding: 0 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #fff;
  border-bottom: 1px solid var(--border);
  position: sticky;
  top: 0;
  z-index: 20;
}

.topbar h2 {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
}

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
}

.version-info {
  color: var(--muted);
  font-size: 12px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.owner {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--muted-strong);
}

.nickname {
  max-width: 160px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.logout {
  border: 1px solid var(--border-strong);
  background: #fff;
  color: var(--muted-strong);
  border-radius: 7px;
  padding: 5px 12px;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease;
}

.logout:hover {
  border-color: var(--brand);
  color: var(--brand-strong);
}

.content {
  padding: 24px;
  min-width: 0;
}

@media (max-width: 780px) {
  .admin-shell {
    flex-direction: column;
  }

  .sidebar {
    width: 100%;
    height: auto;
    position: static;
    flex-direction: row;
    align-items: center;
    flex-wrap: wrap;
  }

  .collapsed .sidebar {
    width: 100%;
  }

  .brand {
    height: 52px;
    padding: 0 12px;
    border-bottom: 0;
    flex: none;
  }

  .owner-card {
    display: none;
  }

  .menu {
    flex-direction: row;
    align-items: center;
    padding: 6px;
    overflow-x: auto;
    overflow-y: hidden;
    width: 100%;
  }

  .menu-item {
    width: auto;
    padding: 7px 10px;
    font-size: 13px;
  }

  .submenu {
    display: none;
  }

  .collapse-btn {
    display: none;
  }

  .topbar {
    height: 52px;
    padding: 0 12px;
    gap: 8px;
  }

  .topbar h2 {
    font-size: 15px;
    white-space: nowrap;
  }

  .topbar-actions {
    gap: 8px;
  }

  .version-info {
    font-size: 11px;
  }

  .content {
    padding: 12px;
  }
}
</style>
