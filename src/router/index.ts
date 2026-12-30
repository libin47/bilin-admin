import { createRouter, createWebHistory } from 'vue-router'

import AppLayout from '@/layouts/AppLayout.vue'
import { useAuthStore } from '@/stores/auth'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    public?: boolean
  }
}

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { public: true, title: '登录' },
    },
    {
      path: '/',
      component: AppLayout,
      children: [
        {
          path: '',
          name: 'dashboard',
          component: () => import('@/views/DashboardView.vue'),
          meta: { title: '仪表盘' },
        },
        {
          path: 'blogs',
          name: 'blogs',
          component: () => import('@/views/BlogListView.vue'),
          meta: { title: '随笔' },
        },
        {
          path: 'blogs/new',
          name: 'blog-new',
          component: () => import('@/views/BlogEditorView.vue'),
          meta: { title: '新建随笔' },
        },
        {
          path: 'blogs/:id/edit',
          name: 'blog-edit',
          component: () => import('@/views/BlogEditorView.vue'),
          meta: { title: '编辑随笔' },
        },
        {
          path: 'blog-categories',
          name: 'blog-categories',
          component: () => import('@/views/CategoriesView.vue'),
          meta: { title: '分类管理' },
        },
        {
          path: 'blog-categories/new',
          name: 'blog-category-new',
          component: () => import('@/views/CategoryEditorView.vue'),
          meta: { title: '新建分类' },
        },
        {
          path: 'blog-categories/:id/edit',
          name: 'blog-category-edit',
          component: () => import('@/views/CategoryEditorView.vue'),
          meta: { title: '编辑分类' },
        },
        {
          path: 'albums',
          name: 'albums',
          component: () => import('@/views/AlbumsView.vue'),
          meta: { title: '相册管理' },
        },
        {
          path: 'albums/new',
          name: 'album-new',
          component: () => import('@/views/AlbumEditorView.vue'),
          meta: { title: '新建相册' },
        },
        {
          path: 'albums/:id/edit',
          name: 'album-edit',
          component: () => import('@/views/AlbumEditorView.vue'),
          meta: { title: '编辑相册' },
        },
        {
          path: 'albums/volumes',
          name: 'album-volumes',
          component: () => import('@/views/VolumesView.vue'),
          meta: { title: '卷管理' },
        },
        {
          path: 'albums/volumes/new',
          name: 'album-volume-new',
          component: () => import('@/views/VolumeEditorView.vue'),
          meta: { title: '新建卷' },
        },
        {
          path: 'albums/volumes/:id/edit',
          name: 'album-volume-edit',
          component: () => import('@/views/VolumeEditorView.vue'),
          meta: { title: '编辑卷' },
        },
        {
          path: 'images',
          name: 'images',
          component: () => import('@/views/ImagesView.vue'),
          meta: { title: '图床' },
        },
        {
          path: 'shuoshuo',
          name: 'shuoshuo',
          component: () => import('@/views/ShuoshuoView.vue'),
          meta: { title: '说说' },
        },
        {
          path: 'collections',
          name: 'collections',
          component: () => import('@/views/LinkItemsView.vue'),
          props: { kind: 'collection' },
          meta: { title: '收藏' },
        },
        {
          path: 'sites',
          name: 'sites',
          component: () => import('@/views/LinkItemsView.vue'),
          props: { kind: 'site' },
          meta: { title: '站点' },
        },
        {
          path: 'pages',
          name: 'pages',
          component: () => import('@/views/PagesView.vue'),
          meta: { title: '页面管理' },
        },
        {
          path: 'pages/new',
          name: 'page-new',
          component: () => import('@/views/PageEditorView.vue'),
          meta: { title: '新建页面' },
        },
        {
          path: 'pages/:id/edit',
          name: 'page-edit',
          component: () => import('@/views/PageEditorView.vue'),
          meta: { title: '编辑页面' },
        },
        {
          path: 'games',
          name: 'games',
          component: () => import('@/views/GamesView.vue'),
          meta: { title: '游戏' },
        },
        {
          path: 'games/new',
          name: 'game-new',
          component: () => import('@/views/GameEditorView.vue'),
          meta: { title: '新增游戏' },
        },
        {
          path: 'games/:id/edit',
          name: 'game-edit',
          component: () => import('@/views/GameEditorView.vue'),
          meta: { title: '编辑游戏' },
        },
        {
          path: 'footprints',
          name: 'footprints',
          component: () => import('@/views/FootprintsView.vue'),
          meta: { title: '足迹' },
        },
        {
          path: 'footprints/new',
          name: 'footprint-new',
          component: () => import('@/views/FootprintEditorView.vue'),
          meta: { title: '新增足迹' },
        },
        {
          path: 'footprints/:id/edit',
          name: 'footprint-edit',
          component: () => import('@/views/FootprintEditorView.vue'),
          meta: { title: '编辑足迹' },
        },
        {
          path: 'trips',
          name: 'trips',
          component: () => import('@/views/TripsView.vue'),
          meta: { title: '行程' },
        },
        {
          path: 'trips/new',
          name: 'trip-new',
          component: () => import('@/views/TripEditorView.vue'),
          meta: { title: '新增行程' },
        },
        {
          path: 'trips/:id/edit',
          name: 'trip-edit',
          component: () => import('@/views/TripEditorView.vue'),
          meta: { title: '编辑行程' },
        },
        {
          path: 'comments',
          name: 'comments',
          component: () => import('@/views/CommentsView.vue'),
          meta: { title: '评论' },
        },
        {
          path: 'friends',
          name: 'friends',
          component: () => import('@/views/FriendsView.vue'),
          meta: { title: '友链' },
        },
        {
          path: 'users',
          name: 'users',
          component: () => import('@/views/UsersView.vue'),
          meta: { title: '用户' },
        },
        {
          path: 'home',
          name: 'home',
          component: () => import('@/views/HomeView.vue'),
          props: { section: 'general' },
          meta: { title: '首页设置' },
        },
        {
          path: 'home/static',
          name: 'home-static',
          component: () => import('@/views/HomeView.vue'),
          props: { section: 'static' },
          meta: { title: '静态首页' },
        },
        {
          path: 'home/dynamic',
          name: 'home-dynamic',
          component: () => import('@/views/HomeView.vue'),
          props: { section: 'dynamic' },
          meta: { title: '动态首页' },
        },
        {
          path: 'stats',
          name: 'stats',
          component: () => import('@/views/StatsView.vue'),
          meta: { title: '数据' },
        },
        {
          path: 'system',
          name: 'system',
          component: () => import('@/views/SystemView.vue'),
          meta: { title: '系统与备份' },
        },
        {
          path: 'settings',
          name: 'settings',
          component: () => import('@/views/SettingsView.vue'),
          meta: { title: '设定' },
        },
      ],
    },
  ],
})

router.beforeEach(async (to) => {
  if (to.meta.public) return true
  const auth = useAuthStore()
  if (auth.user) return true
  try {
    await auth.fetchMe()
    return true
  } catch {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
})

export default router
