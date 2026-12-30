<script setup lang="ts">
const props = withDefaults(defineProps<{ name: string; size?: number }>(), { size: 18 })

const paths: Record<string, string[]> = {
  dashboard: [
    'M4 4h6v6H4z',
    'M14 4h6v6h-6z',
    'M4 14h6v6H4z',
    'M14 14h6v6h-6z',
  ],
  blog: [
    'M5 4.5A1.5 1.5 0 0 1 6.5 3H19v18H6.5A1.5 1.5 0 0 1 5 19.5z',
    'M9 7h6',
    'M9 11h6',
  ],
  folder: [
    'M3 7.5A2.5 2.5 0 0 1 5.5 5h3l2 2.5h8A2.5 2.5 0 0 1 21 10v7a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17z',
  ],
  volume: [
    'M12 3 3 7.5l9 4.5 9-4.5z',
    'M3 12l9 4.5L21 12',
    'M3 16.5 12 21l9-4.5',
  ],
  album: [
    'M3 6h18v12H3z',
    'M3 15l4.5-4.5 3.5 3.5L15 10l6 6',
    'M8.5 9.5h.01',
  ],
  image: [
    'M3 5h18v14H3z',
    'M3 15.5 8 11l4 4 3-3 5 5',
    'M8.5 8.5h.01',
  ],
  page: [
    'M6 3h8l4 4v14H6z',
    'M14 3v4h4',
    'M9 12h6',
    'M9 16h6',
  ],
  game: [
    'M7.5 7h9A4.5 4.5 0 0 1 21 11.5v1A4.5 4.5 0 0 1 16.5 17h-9A4.5 4.5 0 0 1 3 12.5v-1A4.5 4.5 0 0 1 7.5 7z',
    'M8 10.5v3',
    'M6.5 12h3',
    'M16 11h.01',
    'M18 13h.01',
  ],
  footprint: [
    'M12 21s7-5.4 7-11a7 7 0 1 0-14 0c0 5.6 7 11 7 11z',
    'M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  ],
  trip: [
    'M6 21V4h11l-1.5 3.5L17 11H6',
  ],
  comment: [
    'M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H9l-5 4z',
    'M8 8.5h8',
    'M8 11.5h5',
  ],
  friend: [
    'M10 13.5a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7L11.4 6.4',
    'M14 10.5a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 0 0 5.7 5.7l1.4-1.4',
  ],
  user: [
    'M16 19.5v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1.5',
    'M9.5 10.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
    'M21 19.5v-1.5a4 4 0 0 0-3-3.9',
    'M16 3.7a4 4 0 0 1 0 7.6',
  ],
  home: [
    'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z',
    'M9.5 21v-6h5v6',
  ],
  stats: [
    'M4 20V9',
    'M10 20V4',
    'M16 20v-7',
    'M22 20H2',
  ],
  system: [
    'M4 5h16v5H4z',
    'M4 14h16v5H4z',
    'M8 7.5h.01',
    'M8 16.5h.01',
  ],
  settings: [
    'M4 7h9',
    'M17 7h3',
    'M13 4.5v5',
    'M4 17h3',
    'M11 17h9',
    'M7 14.5v5',
  ],
  shuoshuo: [
    'M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v8.5a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 4v-4H5.5A1.5 1.5 0 0 1 4 14z',
    'M8 8h8',
    'M8 11.5h5',
  ],
  collection: [
    'M5 4.5h14a1 1 0 0 1 1 1V19l-3.2-2.2L13.6 19l-1.6-2.2L10.4 19 7.2 16.8 4 19V5.5a1 1 0 0 1 1-1z',
    'M8.5 8.5h7',
    'M8.5 12h5',
  ],
  site: [
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
    'M3.5 12h17',
    'M12 3a14 14 0 0 1 0 18',
    'M12 3a14 14 0 0 0 0 18',
  ],
}
</script>

<template>
  <svg
    class="nav-icon"
    :width="props.size"
    :height="props.size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path v-for="(d, index) in paths[props.name] ?? paths.dashboard" :key="index" :d="d" />
  </svg>
</template>

<style scoped>
.nav-icon {
  flex: none;
}
</style>
