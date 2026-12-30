<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'

type MapOverview = components['schemas']['MapOverview']

type Feature = {
  properties?: { name?: string; adcode?: string | number }
  geometry?: { type?: string; coordinates?: unknown }
}

type Projector = (lng: number, lat: number) => { x: number; y: number }

const emit = defineEmits<{
  select: [
    payload: {
      adcode: string
      name: string
      city: string
      district: string
      lat: number | null
      lng: number | null
      level: string
    },
  ]
}>()

const overview = ref<MapOverview | null>(null)
const adcode = ref('')
const loading = ref(false)
const error = ref('')

const features = computed<Feature[]>(() => {
  const boundary = overview.value?.boundary as { features?: Feature[] } | undefined
  return boundary?.features ?? []
})

function collectPoints(geometry: Feature['geometry'], sink: number[][]) {
  function walk(node: unknown) {
    if (!Array.isArray(node)) return
    if (node.length >= 2 && typeof node[0] === 'number' && typeof node[1] === 'number') {
      sink.push([node[0], node[1]])
      return
    }
    for (const child of node) walk(child)
  }
  walk(geometry?.coordinates)
}

const projection = computed(() => {
  const points: number[][] = []
  for (const feature of features.value) collectPoints(feature.geometry, points)
  if (points.length === 0) return null
  let minLng = Infinity
  let maxLng = -Infinity
  let minLat = Infinity
  let maxLat = -Infinity
  for (const [lng = 0, lat = 0] of points) {
    minLng = Math.min(minLng, lng)
    maxLng = Math.max(maxLng, lng)
    minLat = Math.min(minLat, lat)
    maxLat = Math.max(maxLat, lat)
  }
  const width = 1000
  const padding = 14
  const ratio = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180) || 1
  const spanX = Math.max((maxLng - minLng) * ratio, 0.4)
  const spanY = Math.max(maxLat - minLat, 0.4)
  const height = Math.round(Math.min(600, Math.max(280, (width * spanY) / spanX)))
  // 统一缩放比例，避免经纬度方向被拉伸
  const scale = Math.min(
    (width - padding * 2) / spanX,
    (height - padding * 2) / spanY,
  )
  const offsetX = (width - spanX * scale) / 2
  const offsetY = (height - spanY * scale) / 2
  const project: Projector = (lng, lat) => ({
    x: offsetX + (lng - minLng) * ratio * scale,
    y: offsetY + (maxLat - lat) * scale,
  })
  return { width, height, project }
})

function geometryPath(geometry: Feature['geometry'], project: Projector) {
  if (!geometry) return ''
  const parts: string[] = []
  const polygonPath = (polygon: unknown) => {
    if (!Array.isArray(polygon)) return
    for (const ring of polygon) {
      if (!Array.isArray(ring) || ring.length === 0) continue
      ring.forEach((pair, index) => {
        if (!Array.isArray(pair) || pair.length < 2) return
        const point = project(Number(pair[0]), Number(pair[1]))
        parts.push(
          `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`,
        )
      })
      parts.push('Z')
    }
  }
  if (geometry.type === 'Polygon') polygonPath(geometry.coordinates)
  else if (geometry.type === 'MultiPolygon' && Array.isArray(geometry.coordinates)) {
    for (const polygon of geometry.coordinates) polygonPath(polygon)
  }
  return parts.join(' ')
}

const regions = computed(() =>
  features.value.map((feature, index) => {
    const code = String(feature.properties?.adcode ?? '')
    const name = feature.properties?.name ?? code
    const visited =
      (overview.value?.regions ?? []).find((item) => item.adcode === code)?.visited ?? false
    const path = projection.value
      ? geometryPath(feature.geometry, projection.value.project)
      : ''
    return { code, name, visited, path, key: `${code}-${index}` }
  }),
)

async function load(next?: string) {
  loading.value = true
  error.value = ''
  try {
    const { data, error: err } = await api.GET('/api/v1/map/overview', {
      params: { query: next ? { adcode: next } : {} },
    })
    if (err) throw new Error(apiMessage(err))
    overview.value = (data?.data ?? null) as MapOverview | null
    adcode.value = overview.value?.adcode ?? ''
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '地图加载失败'
  } finally {
    loading.value = false
  }
}

function pick(region: { code: string; name: string }) {
  if (!region.code || !overview.value) return
  const level = overview.value.level ?? 'country'
  const stat = (overview.value.regions ?? []).find((item) => item.adcode === region.code)
  const lat = typeof stat?.lat === 'number' ? stat.lat : null
  const lng = typeof stat?.lng === 'number' ? stat.lng : null
  if (level === 'country') {
    load(region.code)
    return
  }
  const currentName = overview.value.name ?? ''
  if (level === 'province') {
    emit('select', {
      adcode: region.code,
      name: region.name,
      city: region.name,
      district: '',
      lat,
      lng,
      level: 'city',
    })
    load(region.code)
    return
  }
  emit('select', {
    adcode: region.code,
    name: region.name,
    city: currentName,
    district: region.name,
    lat,
    lng,
    level: 'district',
  })
}

onMounted(() => load())
</script>

<template>
  <div class="geo-picker">
    <div class="geo-picker-head">
      <div class="geo-crumbs">
        <button
          v-for="(item, index) in overview?.breadcrumb ?? []"
          :key="item.adcode"
          type="button"
          class="geo-crumb"
          :class="{ current: index === (overview?.breadcrumb?.length ?? 0) - 1 }"
          @click="item.adcode !== adcode && load(item.adcode)"
        >
          {{ item.name }}
        </button>
      </div>
      <button type="button" class="btn" @click="load()">回到全国</button>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>
    <p v-else-if="loading" class="muted">地图加载中…</p>

    <svg
      v-if="projection && !loading"
      :viewBox="`0 0 ${projection.width} ${projection.height}`"
      class="geo-svg"
      role="img"
      aria-label="行政区划选点"
    >
      <path
        v-for="region in regions"
        :key="region.key"
        :d="region.path"
        class="geo-region"
        :class="{ visited: region.visited }"
        fill-rule="evenodd"
        @click="pick(region)"
      >
        <title>{{ region.name }}</title>
      </path>
    </svg>

    <p class="geo-tip">
      <Tip text="点击省份下钻，点击城市填入城市与坐标，点击区县补齐县区；也可以在上方用地址搜索（未配置地图 Key 时，搜索仅覆盖已浏览过的行政区划）。" />
      <span>地图选点</span>
    </p>
  </div>
</template>

<style scoped>
.geo-picker {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.geo-tip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin: 0;
  color: var(--muted);
  font-size: 12px;
}

.geo-picker-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.geo-crumbs {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.geo-crumb {
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid rgba(47, 125, 106, 0.28);
  background: transparent;
  color: var(--brand-strong);
  font-size: 12px;
  cursor: pointer;
}

.geo-crumb.current {
  border-color: var(--border-strong);
  color: var(--text);
  background: var(--brand-softer);
}

.geo-svg {
  width: 100%;
  height: auto;
  max-height: 460px;
  border-radius: 12px;
  background: radial-gradient(circle at 50% 20%, #ffffff, #e4f0eb 70%);
  border: 1px solid var(--border);
}

.geo-region {
  fill: rgba(23, 62, 53, 0.08);
  stroke: rgba(23, 62, 53, 0.18);
  stroke-width: 1;
  cursor: pointer;
  vector-effect: non-scaling-stroke;
  transition: fill 0.2s ease, stroke 0.2s ease;
}

.geo-region:hover {
  fill: rgba(63, 155, 133, 0.28);
  stroke: rgba(63, 155, 133, 0.8);
}

.geo-region.visited {
  fill: rgba(63, 155, 133, 0.5);
  stroke: var(--brand-strong);
}
</style>
