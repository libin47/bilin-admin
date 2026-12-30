<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'

type Album = components['schemas']['Album']
type AdminVolume = components['schemas']['AlbumVolume']

const route = useRoute()
const router = useRouter()
const items = ref<AdminVolume[]>([])
const albums = ref<Album[]>([])
const error = ref('')
const loading = ref(false)

const albumFilter = computed(() => {
  const raw = route.query.album_id
  return typeof raw === 'string' && raw ? Number(raw) : undefined
})

const ACCESS_LABEL: Record<string, string> = {
  public: '公开',
  hidden: '仅主人',
  question: '答题可见',
  login: '登录可见',
  verified: '审核可见',
  specified: '指定可见',
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const { data, error: err } = await api.GET('/api/v1/admin/volumes', {
      params: {
        query: { page_size: 100, album_id: albumFilter.value },
      },
    })
    if (err) throw new Error(apiMessage(err))
    items.value = (data?.data?.items ?? []) as AdminVolume[]
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '加载失败'
  } finally {
    loading.value = false
  }
}

async function loadAlbums() {
  const { data } = await api.GET('/api/v1/admin/albums')
  albums.value = (data?.data ?? []) as Album[]
}

function changeAlbum(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  router.replace({
    name: 'album-volumes',
    query: value ? { album_id: value } : {},
  })
}

async function remove(item: AdminVolume) {
  if (!item.id || !window.confirm(`确认删除卷「${item.name}」？`)) return
  const { error: err } = await api.DELETE('/api/v1/admin/volumes/{volume_id}', {
    params: { path: { volume_id: item.id } },
  })
  if (err) {
    error.value = apiMessage(err)
    return
  }
  await load()
}

watch(() => route.query.album_id, load)
onMounted(async () => {
  await Promise.all([loadAlbums(), load()])
})
</script>

<template>
  <section>
    <div class="page-bar">
      <div>
        <h1>
          卷管理
          <Tip text="删除卷时，仅回收不再被其他卷引用的图片文件。" />
        </h1>
      </div>
      <div>
        <RouterLink class="btn" to="/albums">相册管理</RouterLink>
        <RouterLink class="btn primary" to="/albums/volumes/new">新建卷</RouterLink>
      </div>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>

    <div class="panel" style="margin-bottom: 16px">
      <div class="field-row">
        <div class="field">
          <label>按册筛选</label>
          <select :value="albumFilter ?? ''" @change="changeAlbum">
            <option value="">全部相册</option>
            <option v-for="album in albums" :key="album.id" :value="album.id">
              {{ album.name }}
            </option>
          </select>
        </div>
      </div>
    </div>

    <div class="panel">
      <p v-if="loading" class="muted">加载中…</p>
      <p v-else-if="items.length === 0" class="muted">这个范围里还没有卷。</p>
      <table v-else class="data-table">
        <thead>
          <tr>
            <th>封面</th>
            <th>卷名</th>
            <th>所属册</th>
            <th>权限</th>
            <th>图片</th>
            <th>浏览</th>
            <th>创建 / 修改</th>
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
                style="width: 64px; height: 42px; object-fit: cover; border-radius: 6px"
              />
              <span v-else class="muted">—</span>
            </td>
            <td>
              {{ item.name }}
              <span v-if="item.is_system" class="muted">（系统）</span>
            </td>
            <td class="muted">{{ item.album_name }}</td>
            <td class="muted">
              {{ ACCESS_LABEL[item.access_type ?? ''] ?? item.access_type }}
            </td>
            <td>{{ item.image_count }}</td>
            <td>{{ item.views }}</td>
            <td class="muted">
              {{ item.created_at?.slice(0, 10) }} /
              {{ item.updated_at?.slice(0, 10) }}
            </td>
            <td>
              <RouterLink class="btn" :to="`/albums/volumes/${item.id}/edit`">
                编辑
              </RouterLink>
              <button
                class="btn danger"
                type="button"
                :disabled="item.is_system"
                @click="remove(item)"
              >
                删除
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
