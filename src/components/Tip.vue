<script setup lang="ts">
defineProps<{ text: string }>()
</script>

<template>
  <span class="tip" tabindex="0" role="note" :aria-label="text">
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8" />
      <path d="M12 10.8v5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" />
      <circle cx="12" cy="7.9" r="1.1" fill="currentColor" />
    </svg>
    <span class="tip-bubble" role="tooltip">{{ text }}</span>
  </span>
</template>

<style scoped>
.tip {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-left: 5px;
  color: var(--muted);
  cursor: help;
  vertical-align: middle;
  outline: none;
  flex: none;
}

.tip:hover,
.tip:focus-visible {
  color: var(--brand-strong);
}

.tip-bubble {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 9px);
  z-index: 120;
  width: max-content;
  max-width: min(280px, 72vw);
  padding: 7px 10px;
  border-radius: 8px;
  background: #1b2a26;
  color: #fff;
  font-size: 12px;
  font-weight: 400;
  line-height: 1.65;
  letter-spacing: normal;
  text-align: left;
  white-space: normal;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translate(-50%, 3px);
  transition: opacity 0.15s ease, transform 0.15s ease, visibility 0.15s ease;
  box-shadow: 0 10px 26px rgba(16, 33, 28, 0.28);
}

.tip-bubble::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 100%;
  width: 8px;
  height: 8px;
  background: #1b2a26;
  transform: translate(-50%, -4px) rotate(45deg);
}

.tip:hover .tip-bubble,
.tip:focus-visible .tip-bubble {
  opacity: 1;
  visibility: visible;
  transform: translate(-50%, 0);
}
</style>
