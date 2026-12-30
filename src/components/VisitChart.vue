<script setup lang="ts">
import { computed } from 'vue'

type Point = {
  label: string
  pv: number
  uv: number
}

const props = withDefaults(
  defineProps<{
    points: Point[]
    height?: number
  }>(),
  { height: 220 },
)

const WIDTH = 720
const PADDING = { top: 16, right: 16, bottom: 28, left: 36 }

const maxValue = computed(() => {
  const peak = Math.max(1, ...props.points.map((item) => Math.max(item.pv, item.uv)))
  const magnitude = Math.pow(10, Math.max(0, Math.floor(Math.log10(peak))))
  return Math.ceil(peak / magnitude) * magnitude
})

const plotWidth = computed(() => WIDTH - PADDING.left - PADDING.right)
const plotHeight = computed(() => props.height - PADDING.top - PADDING.bottom)

function x(index: number): number {
  const count = props.points.length || 1
  const step = plotWidth.value / count
  return PADDING.left + step * (index + 0.5)
}

function y(value: number): number {
  return PADDING.top + plotHeight.value * (1 - value / maxValue.value)
}

const barWidth = computed(() => {
  const count = props.points.length || 1
  return Math.max(2, Math.min(18, (plotWidth.value / count) * 0.55))
})

const bars = computed(() =>
  props.points.map((item, index) => ({
    key: item.label,
    label: item.label,
    x: x(index) - barWidth.value / 2,
    y: y(item.pv),
    width: barWidth.value,
    height: Math.max(0, y(0) - y(item.pv)),
    pv: item.pv,
    uv: item.uv,
  })),
)

const uvLine = computed(() =>
  props.points.map((item, index) => `${x(index)},${y(item.uv)}`).join(' '),
)

const dots = computed(() =>
  props.points.map((item, index) => ({
    key: item.label,
    cx: x(index),
    cy: y(item.uv),
    pv: item.pv,
    uv: item.uv,
    label: item.label,
  })),
)

const ticks = computed(() => {
  const values = [0, maxValue.value / 2, maxValue.value]
  return values.map((value) => ({
    value: Math.round(value),
    y: y(value),
  }))
})

const labels = computed(() => {
  const count = props.points.length
  const step = count > 16 ? 4 : count > 12 ? 2 : 1
  return props.points
    .map((item, index) => ({ text: item.label, index }))
    .filter((item) => item.index % step === 0)
})
</script>

<template>
  <div class="chart-wrap">
    <svg
      :viewBox="`0 0 ${WIDTH} ${height}`"
      class="chart"
      role="img"
      aria-label="访问趋势图"
    >
      <g v-for="tick in ticks" :key="tick.value">
        <line
          :x1="PADDING.left"
          :x2="WIDTH - PADDING.right"
          :y1="tick.y"
          :y2="tick.y"
          class="grid"
        />
        <text :x="PADDING.left - 8" :y="tick.y + 4" text-anchor="end" class="axis">
          {{ tick.value }}
        </text>
      </g>

      <g v-for="bar in bars" :key="`bar-${bar.key}`">
        <rect
          :x="bar.x"
          :y="bar.y"
          :width="bar.width"
          :height="bar.height"
          rx="2"
          class="bar"
        >
          <title>{{ bar.label }}：PV {{ bar.pv }} / IP {{ bar.uv }}</title>
        </rect>
      </g>

      <polyline :points="uvLine" class="uv-line" />
      <g v-for="dot in dots" :key="`dot-${dot.key}`">
        <circle :cx="dot.cx" :cy="dot.cy" r="3" class="uv-dot">
          <title>{{ dot.label }}：PV {{ dot.pv }} / IP {{ dot.uv }}</title>
        </circle>
      </g>

      <text
        v-for="label in labels"
        :key="`label-${label.index}`"
        :x="x(label.index)"
        :y="height - 8"
        text-anchor="middle"
        class="axis"
      >
        {{ label.text }}
      </text>
    </svg>

    <div class="legend">
      <span><i class="swatch bar-swatch" /> PV（浏览量）</span>
      <span><i class="swatch dot-swatch" /> IP（访客数）</span>
    </div>
  </div>
</template>

<style scoped>
.chart-wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.chart {
  width: 100%;
  height: auto;
  display: block;
}

.grid {
  stroke: var(--border);
  stroke-width: 1;
}

.axis {
  fill: var(--muted);
  font-size: 11px;
}

.bar {
  fill: rgba(63, 155, 133, 0.75);
  transition: fill 0.15s ease;
}

.bar:hover {
  fill: var(--brand-strong);
}

.uv-line {
  fill: none;
  stroke: var(--warning);
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
}

.uv-dot {
  fill: var(--warning);
  stroke: #ffffff;
  stroke-width: 1.5;
}

.legend {
  display: flex;
  gap: 18px;
  color: var(--muted);
  font-size: 12px;
}

.legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.swatch {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 2px;
}

.bar-swatch {
  background: rgba(63, 155, 133, 0.8);
}

.dot-swatch {
  border-radius: 50%;
  background: var(--warning);
}
</style>
