<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import { uploadImage } from '@/api/upload'
import type { components } from '@/api/schema'

type Trip = components['schemas']['Trip']
type FootprintBrief = components['schemas']['FootprintBrief']

const route = useRoute()
const router = useRouter()

const tripId = computed(() => {
  const raw = route.params.id
  return typeof raw === 'string' && raw ? Number(raw) : null
})

const stops = ref<FootprintBrief[]>([])
const coverUrl = ref('')
const saving = ref(false)
const uploading = ref(false)
const ordering = ref(false)
const orderDirty = ref(false)
const error = ref('')
const message = ref('')

const form = reactive({
  name: '',
  description: '',
  start_date: '',
  end_date: '',
  cover_hash: '',
})

async function loadTrip(id: number) {
  const { data, error: err } = await api.GET('/api/v1/admin/trips/{trip_id}', {
    params: { path: { trip_id: id } },
  })
  if (err || !data?.data) {
    error.value = apiMessage(err)
    return
  }
  const trip = data.data as Trip
  form.name = trip.name ?? ''
  form.description = trip.description ?? ''
  form.start_date = trip.start_date ?? ''
  form.end_date = trip.end_date ?? ''
  form.cover_hash = trip.cover_hash ?? ''
  coverUrl.value = trip.cover_url ?? ''
  stops.value = [...(trip.footprints ?? [])]
  orderDirty.value = false
}

async function uploadCover(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  uploading.value = true
  error.value = ''
  try {
    const image = await uploadImage(file, 'content')
    form.cover_hash = image.hash
    coverUrl.value = image.thumb400 ?? image.url
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '上传失败'
  } finally {
    uploading.value = false
  }
}

async function saveTrip() {
  if (saving.value) return
  if (!form.name.trim()) {
    error.value = '请填写行程名称'
    return
  }
  saving.value = true
  error.value = ''
  message.value = ''
  const body = {
    name: form.name.trim(),
    description: form.description,
    start_date: form.start_date || null,
    end_date: form.end_date || null,
    cover_hash: form.cover_hash || null,
  }
  try {
    if (tripId.value) {
      const { error: err } = await api.PATCH('/api/v1/admin/trips/{trip_id}', {
        params: { path: { trip_id: tripId.value } },
        body,
      })
      if (err) throw new Error(apiMessage(err))
      await loadTrip(tripId.value)
      message.value = '已保存。'
    } else {
      const { data, error: err } = await api.POST('/api/v1/admin/trips', { body })
      if (err) throw new Error(apiMessage(err))
      const created = data?.data as Trip | undefined
      if (created?.id) {
        await router.replace(`/trips/${created.id}/edit`)
        await loadTrip(created.id)
        message.value = '行程已创建，可以继续添加足迹。'
      } else {
        await router.push('/trips')
      }
    }
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '保存失败'
  } finally {
    saving.value = false
  }
}

function move(index: number, delta: number) {
  const target = index + delta
  if (target < 0 || target >= stops.value.length) return
  const next = [...stops.value]
  const [row] = next.splice(index, 1)
  if (!row) return
  next.splice(target, 0, row)
  stops.value = next
  orderDirty.value = true
}

async function saveOrder() {
  if (!tripId.value || ordering.value) return
  ordering.value = true
  error.value = ''
  message.value = ''
  try {
    const { data, error: err } = await api.PUT(
      '/api/v1/admin/trips/{trip_id}/footprints/order',
      {
        params: { path: { trip_id: tripId.value } },
        body: { ids: stops.value.map((item) => item.id).filter((id): id is number => !!id) },
      },
    )
    if (err) throw new Error(apiMessage(err))
    const trip = data?.data as Trip | undefined
    stops.value = [...(trip?.footprints ?? [])]
    orderDirty.value = false
    message.value = '足迹顺序已保存。'
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '排序保存失败'
  } finally {
    ordering.value = false
  }
}

function stopName(item: FootprintBrief) {
  return (
    item.title ||
    item.tile_name ||
    [item.city, item.district].filter(Boolean).join(' · ') ||
    '未命名足迹'
  )
}

function dateRange(item: FootprintBrief) {
  const arrive = item.arrive_date ?? ''
  return item.leave_date ? `${arrive} — ${item.leave_date}` : `${arrive} 至今`
}

onMounted(async () => {
  if (tripId.value) await loadTrip(tripId.value)
})
</script>

<template>
  <section>
    <div class="page-bar">
      <div>
        <h1>
          {{ tripId ? '编辑行程' : '新增行程' }}
          <Tip text="封面归档进「行程封面卷」；足迹只能在足迹页面关联，这里只调整顺序。" />
        </h1>
      </div>
      <div>
        <RouterLink class="btn" to="/trips">返回列表</RouterLink>
        <button class="btn primary" type="button" :disabled="saving" @click="saveTrip">
          {{ saving ? '保存中…' : '保存行程' }}
        </button>
      </div>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>
    <p v-if="message" class="hint">{{ message }}</p>

    <div class="panel" style="margin-bottom: 16px">
      <div class="field">
        <label>行程名称</label>
        <input v-model="form.name" placeholder="如：2024 夏日南行" />
      </div>

      <div class="field-row">
        <div class="field">
          <label>开始时间</label>
          <input v-model="form.start_date" type="date" />
        </div>
        <div class="field">
          <label>结束时间</label>
          <input v-model="form.end_date" type="date" />
        </div>
      </div>

      <div class="field">
        <label>描述（纯文本）</label>
        <textarea v-model="form.description" rows="4" placeholder="这段行程的由来…" />
      </div>

      <div class="field">
        <label>封面</label>
        <div class="cover-row">
          <img v-if="coverUrl" :src="coverUrl" alt="" class="cover-preview" />
          <div v-else class="cover-empty">未上传</div>
          <label class="btn">
            {{ uploading ? '上传中…' : '上传封面' }}
            <input type="file" accept="image/*" hidden @change="uploadCover" />
          </label>
          <button
            v-if="form.cover_hash"
            class="btn danger"
            type="button"
            @click="((form.cover_hash = ''), (coverUrl = ''))"
          >
            清除
          </button>
        </div>
      </div>
    </div>

    <div v-if="tripId" class="panel">
      <div class="field-row" style="align-items: center">
        <h2 style="margin: 0; font-size: 15px">
          足迹顺序
          <Tip text="仅支持排序，不支持在行程侧解绑足迹。" />
        </h2>
        <button
          class="btn"
          type="button"
          :disabled="ordering || !orderDirty"
          @click="saveOrder"
        >
          {{ ordering ? '保存中…' : '保存排序' }}
        </button>
        <RouterLink class="btn" :to="`/footprints/new?trip_id=${tripId}`">
          新增足迹
        </RouterLink>
      </div>

      <p v-if="stops.length === 0" class="muted">
        这段行程还没有足迹，去「足迹」页面新增后会自动追加到这里。
      </p>
      <ol v-else class="order-list">
        <li v-for="(item, index) in stops" :key="item.id" class="order-item">
          <span class="order-index">{{ index + 1 }}</span>
          <div class="order-body">
            <strong>{{ stopName(item) }}</strong>
            <span class="muted">
              {{ [item.city, item.district].filter(Boolean).join(' · ') }} · {{ dateRange(item) }}
            </span>
          </div>
          <div class="order-actions">
            <button class="btn" type="button" :disabled="index === 0" @click="move(index, -1)">
              ↑
            </button>
            <button
              class="btn"
              type="button"
              :disabled="index === stops.length - 1"
              @click="move(index, 1)"
            >
              ↓
            </button>
            <RouterLink class="btn" :to="`/footprints/${item.id}/edit`">编辑</RouterLink>
          </div>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
.cover-row {
  display: flex;
  align-items: flex-end;
  gap: 12px;
}

.cover-preview {
  width: 180px;
  height: 100px;
  border-radius: 8px;
  object-fit: cover;
  border: 1px solid var(--border-strong);
}

.cover-empty {
  width: 180px;
  height: 100px;
  display: grid;
  place-items: center;
  border: 1px dashed var(--border-strong);
  border-radius: 8px;
  color: var(--muted);
  font-size: 12px;
}

.order-list {
  list-style: none;
  margin: 12px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.order-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: var(--brand-softer);
}

.order-index {
  width: 24px;
  height: 24px;
  flex: none;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: rgba(183, 121, 31, 0.16);
  color: var(--warning);
  font-size: 12px;
}

.order-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.order-actions {
  display: flex;
  gap: 6px;
}
</style>
