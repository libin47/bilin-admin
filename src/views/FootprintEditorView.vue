<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import GeoPicker from '@/components/GeoPicker.vue'
import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import { uploadImage } from '@/api/upload'
import type { components } from '@/api/schema'

type FootprintDetail = components['schemas']['FootprintDetail']
type TripBrief = components['schemas']['TripBrief']
type GeoPlace = components['schemas']['GeoPlace']

const route = useRoute()
const router = useRouter()

const footprintId = computed(() => {
  const raw = route.params.id
  return typeof raw === 'string' && raw ? Number(raw) : null
})

const trips = ref<TripBrief[]>([])
const places = ref<GeoPlace[]>([])
const keyword = ref('')
const searching = ref(false)
const saving = ref(false)
const uploading = ref(false)
const error = ref('')
const message = ref('')
const coverUrl = ref('')

const form = reactive({
  trip_id: '' as number | string,
  type: 'travel',
  arrive_date: '',
  ongoing: false,
  leave_date: '',
  city: '',
  district: '',
  adcode: '',
  lat: '' as number | string,
  lng: '' as number | string,
  tile_name: '',
  title: '',
  description: '',
  cover_hash: '',
})

function applyPlace(place: GeoPlace) {
  const city = place.city || (place.level === 'city' ? place.name : '') || ''
  if (city) form.city = city
  if (place.level === 'district' && place.name) form.district = place.name
  else if (place.district) form.district = place.district
  if (place.adcode) form.adcode = place.adcode
  if (typeof place.lat === 'number') form.lat = place.lat
  if (typeof place.lng === 'number') form.lng = place.lng
}

async function searchPlaces() {
  if (!keyword.value.trim() || searching.value) return
  searching.value = true
  error.value = ''
  message.value = ''
  try {
    const { data, error: err } = await api.GET('/api/v1/geo/search', {
      params: { query: { keyword: keyword.value.trim() } },
    })
    if (err) throw new Error(apiMessage(err))
    places.value = (data?.data?.items ?? []) as GeoPlace[]
    if (places.value.length === 0) message.value = '没有找到匹配的地名。'
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '搜索失败'
  } finally {
    searching.value = false
  }
}

async function reverseLookup() {
  const lat = Number(form.lat)
  const lng = Number(form.lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    error.value = '请先填写经纬度'
    return
  }
  searching.value = true
  error.value = ''
  try {
    const { data, error: err } = await api.GET('/api/v1/geo/reverse', {
      params: { query: { lat, lng } },
    })
    if (err) throw new Error(apiMessage(err))
    if (data?.data) {
      applyPlace(data.data as GeoPlace)
      message.value = '已按坐标反查行政区划。'
    }
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '反查失败'
  } finally {
    searching.value = false
  }
}

function onMapSelect(payload: {
  adcode: string
  city: string
  district: string
  lat: number | null
  lng: number | null
}) {
  if (payload.city) form.city = payload.city
  if (payload.district) form.district = payload.district
  if (payload.adcode) form.adcode = payload.adcode
  if (typeof payload.lat === 'number') form.lat = payload.lat
  if (typeof payload.lng === 'number') form.lng = payload.lng
  message.value = '已从地图选点填入城市与坐标。'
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

async function loadTrips() {
  const { data } = await api.GET('/api/v1/admin/trips', {
    params: { query: { page_size: 100 } },
  })
  trips.value = (data?.data?.items ?? []) as TripBrief[]
}

async function loadFootprint(id: number) {
  const { data, error: err } = await api.GET('/api/v1/admin/footprints/{footprint_id}', {
    params: { path: { footprint_id: id } },
  })
  if (err || !data?.data) {
    error.value = apiMessage(err)
    return
  }
  const footprint = data.data as FootprintDetail
  form.trip_id = footprint.trip_id ?? ''
  form.type = footprint.type ?? 'travel'
  form.arrive_date = footprint.arrive_date ?? ''
  form.ongoing = !footprint.leave_date
  form.leave_date = footprint.leave_date ?? ''
  form.city = footprint.city ?? ''
  form.district = footprint.district ?? ''
  form.adcode = footprint.adcode ?? ''
  form.lat = footprint.lat ?? ''
  form.lng = footprint.lng ?? ''
  form.tile_name = footprint.tile_name ?? ''
  form.title = footprint.title ?? ''
  form.description = footprint.description ?? ''
  form.cover_hash = footprint.cover_hash ?? ''
  coverUrl.value = footprint.cover_url ?? ''
}

async function save() {
  if (saving.value) return
  if (!form.trip_id) {
    error.value = '请选择所属行程'
    return
  }
  if (!form.arrive_date) {
    error.value = '请填写抵达时间'
    return
  }
  if (!form.city.trim()) {
    error.value = '请填写城市'
    return
  }
  saving.value = true
  error.value = ''
  message.value = ''
  const body = {
    trip_id: Number(form.trip_id),
    type: form.type,
    arrive_date: form.arrive_date,
    leave_date: form.ongoing ? null : form.leave_date || null,
    city: form.city.trim(),
    district: form.district.trim() || null,
    adcode: form.adcode.trim() || null,
    lat: form.lat === '' ? null : Number(form.lat),
    lng: form.lng === '' ? null : Number(form.lng),
    tile_name: form.tile_name.trim() || null,
    title: form.title.trim() || null,
    description: form.description,
    cover_hash: form.cover_hash || null,
  }
  try {
    if (footprintId.value) {
      const { error: err } = await api.PATCH(
        '/api/v1/admin/footprints/{footprint_id}',
        { params: { path: { footprint_id: footprintId.value } }, body },
      )
      if (err) throw new Error(apiMessage(err))
      await loadFootprint(footprintId.value)
      message.value = '已保存。'
    } else {
      const { error: err } = await api.POST('/api/v1/admin/footprints', { body })
      if (err) throw new Error(apiMessage(err))
      await router.push('/footprints')
    }
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '保存失败'
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  await loadTrips()
  if (footprintId.value) {
    await loadFootprint(footprintId.value)
    return
  }
  const preset = Number(route.query.trip_id)
  if (preset) form.trip_id = preset
  else if (trips.value.length === 1) form.trip_id = trips.value[0]?.id ?? ''
})
</script>

<template>
  <section>
    <div class="page-bar">
      <div>
        <h1>
          {{ footprintId ? '编辑足迹' : '新增足迹' }}
          <Tip text="输入城市县区后可用地图或地理编码确定坐标；新增足迹会自动追加到行程末尾。" />
        </h1>
      </div>
      <div>
        <RouterLink class="btn" to="/footprints">返回列表</RouterLink>
        <button class="btn primary" type="button" :disabled="saving" @click="save">
          {{ saving ? '保存中…' : '保存' }}
        </button>
      </div>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>
    <p v-if="message" class="hint">{{ message }}</p>

    <div class="panel" style="margin-bottom: 16px">
      <div class="field-row">
        <div class="field">
          <label>所属行程</label>
          <select v-model="form.trip_id">
            <option value="">请选择行程</option>
            <option v-for="trip in trips" :key="trip.id" :value="trip.id">
              {{ trip.name }}（{{ trip.footprint_count }} 站）
            </option>
          </select>
        </div>
        <div class="field">
          <label>类型</label>
          <select v-model="form.type">
            <option value="travel">旅行</option>
            <option value="stay">常驻</option>
          </select>
        </div>
      </div>

      <div class="field-row">
        <div class="field">
          <label>抵达时间</label>
          <input v-model="form.arrive_date" type="date" />
        </div>
        <div class="field">
          <label>离开时间</label>
          <input v-model="form.leave_date" type="date" :disabled="form.ongoing" />
          <label class="check-line">
            <input v-model="form.ongoing" type="checkbox" />
            至今
          </label>
        </div>
      </div>

      <div class="field-row">
        <div class="field">
          <label>城市（市）</label>
          <input v-model="form.city" placeholder="如：杭州市" />
        </div>
        <div class="field">
          <label>县区（可选）</label>
          <input v-model="form.district" placeholder="如：西湖区" />
        </div>
        <div class="field">
          <label>行政区划编码（可选）</label>
          <input v-model="form.adcode" placeholder="如：330106" />
        </div>
      </div>

      <div class="field-row">
        <div class="field">
          <label>纬度</label>
          <input v-model="form.lat" placeholder="30.26" />
        </div>
        <div class="field">
          <label>经度</label>
          <input v-model="form.lng" placeholder="120.13" />
        </div>
        <div class="field" style="align-self: flex-end">
          <button class="btn" type="button" :disabled="searching" @click="reverseLookup">
            按坐标反查行政区划
          </button>
        </div>
      </div>
    </div>

    <div class="panel" style="margin-bottom: 16px">
      <div class="field-row" style="align-items: flex-end">
        <div class="field">
          <label>按地名搜索</label>
          <input v-model="keyword" placeholder="如：西湖区 / 杭州市" @keyup.enter="searchPlaces" />
        </div>
        <div class="field">
          <button class="btn" type="button" :disabled="searching" @click="searchPlaces">
            {{ searching ? '搜索中…' : '搜索地名' }}
          </button>
        </div>
      </div>

      <ul v-if="places.length > 0" class="geo-results">
        <li v-for="(place, index) in places" :key="`${place.adcode}-${index}`">
          <button type="button" class="btn" @click="applyPlace(place)">
            {{ place.name }}
            <span class="muted">
              {{ [place.province, place.city, place.district].filter(Boolean).join(' / ') }}
              {{ place.adcode ? ` · ${place.adcode}` : '' }}
            </span>
          </button>
        </li>
      </ul>

      <GeoPicker @select="onMapSelect" />
    </div>

    <div class="panel">
      <div class="field-row">
        <div class="field">
          <label>标题（可选）</label>
          <input v-model="form.title" placeholder="如：西湖的清晨" />
        </div>
        <div class="field">
          <label>磁贴名称（可选）</label>
          <input v-model="form.tile_name" placeholder="地图磁贴上显示的名称" />
        </div>
      </div>

      <div class="field">
        <label>描述（纯文本，可选）</label>
        <textarea v-model="form.description" rows="5" placeholder="这一站发生了什么…" />
      </div>

      <div class="field">
        <label>
          封面（可选）
          <Tip text="封面会归档进系统相册「行程封面卷」。" />
        </label>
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
  </section>
</template>

<style scoped>
.check-line {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  color: var(--muted);
  font-size: 12px;
}

.geo-results {
  list-style: none;
  margin: 0 0 12px;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 180px;
  overflow-y: auto;
}

.geo-results .btn {
  width: 100%;
  text-align: left;
}

.cover-row {
  display: flex;
  align-items: flex-end;
  gap: 12px;
}

.cover-preview {
  width: 140px;
  height: 90px;
  border-radius: 8px;
  object-fit: cover;
  border: 1px solid var(--border-strong);
}

.cover-empty {
  width: 140px;
  height: 90px;
  display: grid;
  place-items: center;
  border: 1px dashed var(--border-strong);
  border-radius: 8px;
  color: var(--muted);
  font-size: 12px;
}
</style>
