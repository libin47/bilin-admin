<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Vditor from 'vditor'
import 'vditor/dist/index.css'

import { uploadImage } from '@/api/upload'

const props = defineProps<{ modelValue: string; height?: number }>()
const emit = defineEmits<{ 'update:modelValue': [string] }>()

type EditorMode = 'ir' | 'sv' | 'plain'
type LayoutKind = 'two' | 'three' | 'left-right' | 'right-left'
type LayoutSlot = { url: string; uploading: boolean }

const MODES: { value: EditorMode; label: string }[] = [
  { value: 'ir', label: '即时渲染' },
  { value: 'sv', label: '分屏预览' },
  { value: 'plain', label: '纯文本' },
]

const LAYOUTS: { value: LayoutKind; label: string; hint: string }[] = [
  { value: 'left-right', label: '左一右二', hint: '左大图 + 右侧两张' },
  { value: 'right-left', label: '左二右一', hint: '左侧两张 + 右大图' },
  { value: 'two', label: '双列', hint: '两张并排' },
  { value: 'three', label: '三列', hint: '三张并排' },
]

const mode = ref<EditorMode>('ir')
const host = ref<HTMLDivElement | null>(null)
const plainText = ref(props.modelValue ?? '')
const textareaRef = ref<HTMLTextAreaElement | null>(null)
const layoutOpen = ref(false)
const layoutKind = ref<LayoutKind>('left-right')
const slots = ref<LayoutSlot[]>([
  { url: '', uploading: false },
  { url: '', uploading: false },
  { url: '', uploading: false },
])

let editor: Vditor | null = null
let lastSynced = props.modelValue ?? ''

function syncFromEditor() {
  const value = editor?.getValue() ?? ''
  plainText.value = value
  lastSynced = value
  emit('update:modelValue', value)
}

function parseImageLine(line: string) {
  const match = line.match(/^!\[([^\]]*)\]\((\S+?)(?:\s+"[^"]*")?\)$/)
  if (!match) return null
  return { alt: match[1] ?? '', src: match[2] ?? '' }
}

function buildImage(item: { alt: string; src: string }) {
  const image = document.createElement('img')
  image.src = item.src
  image.alt = item.alt
  image.loading = 'lazy'
  return image
}

function renderLayoutIn(container: HTMLElement) {
  const codes = container.querySelectorAll<HTMLElement>('pre > code.language-img-layout')
  codes.forEach((code) => {
    const pre = code.parentElement
    if (!pre) return
    const lines = (code.textContent ?? '')
      .replace(/\u200b/g, '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
    const layout = lines[0]
    if (layout !== 'two' && layout !== 'three' && layout !== 'left-right' && layout !== 'right-left') {
      return
    }
    const images = lines
      .slice(1)
      .map(parseImageLine)
      .filter((item): item is { alt: string; src: string } => Boolean(item))
    if (images.length === 0) return

    const grid = document.createElement('div')
    grid.className = `img-layout img-layout--${layout}`

    if (layout === 'left-right' || layout === 'right-left') {
      const main = document.createElement('div')
      main.className = 'img-layout__main'
      const stack = document.createElement('div')
      stack.className = 'img-layout__stack'
      const [first, ...rest] = images
      if (first) main.appendChild(buildImage(first))
      rest.forEach((item) => stack.appendChild(buildImage(item)))
      if (layout === 'left-right') grid.append(main, stack)
      else grid.append(stack, main)
    } else {
      images.forEach((item) => grid.appendChild(buildImage(item)))
    }

    pre.replaceWith(grid)
  })
}

function transformHtml(html: string) {
  const template = document.createElement('template')
  template.innerHTML = html
  const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT)
  const targets: Text[] = []
  while (walker.nextNode()) {
    const node = walker.currentNode as Text
    if (!node.nodeValue?.includes('||')) continue
    if (node.parentElement?.closest('pre, code, .md-spoiler')) continue
    targets.push(node)
  }
  targets.forEach((node) => {
    const text = node.nodeValue ?? ''
    const parts = text.split(/\|\|([^|]+?)\|\|/g)
    if (parts.length === 1) return
    const fragment = document.createDocumentFragment()
    parts.forEach((part, index) => {
      if (index % 2 === 1) {
        const span = document.createElement('span')
        span.className = 'md-spoiler'
        span.title = '点击显示隐藏内容'
        span.textContent = part
        fragment.appendChild(span)
      } else if (part) {
        fragment.appendChild(document.createTextNode(part))
      }
    })
    node.replaceWith(fragment)
  })
  return template.innerHTML
}

function applyTheme() {
  if (!host.value) return
  host.value.querySelectorAll<HTMLElement>('.md-spoiler').forEach((item) => {
    item.addEventListener('click', () => item.classList.toggle('is-revealed'))
  })
}

async function handleUpload(files: File[]) {
  for (const file of files) {
    try {
      const image = await uploadImage(file, 'content')
      editor?.insertValue(`![](${image.url})\n`)
      emit('update:modelValue', editor?.getValue() ?? '')
    } catch {
      editor?.tip('图片上传失败')
    }
  }
  return ''
}

function createEditor() {
  if (!host.value || mode.value === 'plain') return
  editor?.destroy()
  editor = new Vditor(host.value, {
    height: props.height ?? 560,
    mode: mode.value === 'sv' ? 'sv' : 'ir',
    theme: 'classic',
    icon: 'ant',
    cache: { enable: false },
    value: props.modelValue ?? '',
    toolbar: [
      'headings',
      'bold',
      'italic',
      'strike',
      '|',
      'list',
      'ordered-list',
      'check',
      '|',
      'quote',
      'code',
      'inline-code',
      'link',
      'upload',
      '|',
      {
        name: 'img-layout',
        tip: '插入图片布局',
        icon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="4" width="8" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="7" rx="1.5"/><rect x="14" y="13" width="7" height="7" rx="1.5"/></svg>',
        click: () => openLayout(),
      },
      {
        name: 'spoiler',
        tip: '插入隐藏内容（||内容||）',
        icon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.6"/><path d="M4 20 20 4"/></svg>',
        click: () => insertSpoiler(),
      },
      '|',
      'table',
      'undo',
      'redo',
      'fullscreen',
    ],
    preview: {
      markdown: { mark: true, sanitize: true },
      transform: (html) => transformHtml(html),
    },
    customRenders: [
      {
        language: 'img-layout',
        render: (element) => renderLayoutIn(element),
      },
    ],
    upload: {
      accept: 'image/*',
      handler: async (files: File[]) => handleUpload(files),
    },
    input: () => syncFromEditor(),
    after: () => applyTheme(),
  })
}

function switchMode(next: EditorMode) {
  if (mode.value === next) return
  if (mode.value !== 'plain' && editor) {
    plainText.value = editor.getValue()
    emit('update:modelValue', plainText.value)
  }
  if (next === 'plain') {
    editor?.destroy()
    editor = null
  }
  mode.value = next
  if (next !== 'plain') {
    // 等待 v-show 容器可见后再初始化
    requestAnimationFrame(() => createEditor())
  } else {
    requestAnimationFrame(() => textareaRef.value?.focus())
  }
}

function updatePlain(event: Event) {
  const value = (event.target as HTMLTextAreaElement).value
  plainText.value = value
  lastSynced = value
  emit('update:modelValue', value)
}

function focusEditor() {
  if (mode.value === 'plain') {
    textareaRef.value?.focus()
    return
  }
  editor?.focus()
}

function insertAtCursor(text: string) {
  if (mode.value === 'plain') {
    const textarea = textareaRef.value
    const start = textarea?.selectionStart ?? plainText.value.length
    const end = textarea?.selectionEnd ?? start
    const next = `${plainText.value.slice(0, start)}${text}${plainText.value.slice(end)}`
    plainText.value = next
    emit('update:modelValue', next)
    requestAnimationFrame(() => {
      if (!textarea) return
      textarea.focus()
      const position = start + text.length
      textarea.setSelectionRange(position, position)
    })
    return
  }
  editor?.insertValue(text)
  syncFromEditor()
  focusEditor()
}

function openLayout() {
  layoutKind.value = 'left-right'
  slots.value = slots.value.map(() => ({ url: '', uploading: false }))
  layoutOpen.value = true
}

function insertSpoiler() {
  const selection = mode.value === 'plain' ? '' : (editor?.getSelection() ?? '')
  if (selection && editor) {
    editor.updateValue(`||${selection}||`)
    syncFromEditor()
    return
  }
  insertAtCursor('||在这里输入隐藏内容||')
}

async function uploadSlot(index: number, event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  const slot = slots.value[index]
  if (!file || !slot) return
  slot.uploading = true
  try {
    const image = await uploadImage(file, 'content')
    slot.url = image.url
  } catch {
    window.alert('图片上传失败')
  } finally {
    slot.uploading = false
  }
}

function insertLayout() {
  const used = layoutKind.value === 'two' ? 2 : 3
  const images = slots.value
    .slice(0, used)
    .map((slot, index) => ({ url: slot.url.trim(), index }))
    .filter((item) => item.url)
  if (images.length === 0) {
    window.alert('请先上传或填写至少一张图片')
    return
  }
  const lines = images.map((item) => `![图片${item.index + 1}](${item.url})`)
  const block = ['```img-layout', layoutKind.value, ...lines, '```'].join('\n')
  insertAtCursor(`${block}\n`)
  layoutOpen.value = false
}

watch(
  () => props.modelValue,
  (value) => {
    const next = value ?? ''
    if (next === lastSynced) return
    lastSynced = next
    if (mode.value === 'plain') {
      if (plainText.value !== next) plainText.value = next
      return
    }
    if (editor && editor.getValue() !== next) editor.setValue(next)
  },
)

onMounted(() => {
  createEditor()
  host.value?.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null
    const spoiler = target?.closest<HTMLElement>('.md-spoiler')
    if (spoiler) spoiler.classList.toggle('is-revealed')
  })
})

onBeforeUnmount(() => {
  editor?.destroy()
  editor = null
})
</script>

<template>
  <div class="md-editor">
    <div class="md-editor__bar">
      <div class="md-editor__modes">
        <button
          v-for="item in MODES"
          :key="item.value"
          class="mode-pill"
          :class="{ active: mode === item.value }"
          type="button"
          @click="switchMode(item.value)"
        >
          {{ item.label }}
        </button>
      </div>
    </div>

    <div v-show="mode !== 'plain'" ref="host" class="markdown-editor" />
    <textarea
      v-show="mode === 'plain'"
      ref="textareaRef"
      class="md-editor__plain"
      :value="plainText"
      spellcheck="false"
      placeholder="在此输入 Markdown 内容…"
      @input="updatePlain"
    />

    <div v-if="layoutOpen" class="layout-backdrop" @click.self="layoutOpen = false">
      <div class="layout-card">
        <div class="layout-head">
          <h3>插入图片布局</h3>
          <button class="btn small" type="button" @click="layoutOpen = false">关闭</button>
        </div>

        <div class="layout-options">
          <button
            v-for="item in LAYOUTS"
            :key="item.value"
            class="layout-option"
            :class="{ active: layoutKind === item.value }"
            type="button"
            @click="layoutKind = item.value"
          >
            <span class="layout-shape" :class="`shape-${item.value}`">
              <i /><i /><i />
            </span>
            <strong>{{ item.label }}</strong>
            <small>{{ item.hint }}</small>
          </button>
        </div>

        <div class="layout-slots">
          <div
            v-for="(slot, index) in slots.slice(0, layoutKind === 'two' ? 2 : 3)"
            :key="index"
            class="layout-slot"
          >
            <div class="slot-thumb">
              <img v-if="slot.url" :src="slot.url" alt="" />
              <span v-else>图 {{ index + 1 }}</span>
            </div>
            <label class="btn small">
              {{ slot.uploading ? '上传中…' : '上传' }}
              <input
                type="file"
                accept="image/*"
                hidden
                :disabled="slot.uploading"
                @change="uploadSlot(index, $event)"
              />
            </label>
            <input v-model="slot.url" type="text" placeholder="或粘贴图片 URL" />
          </div>
        </div>

        <div class="layout-actions">
          <button class="btn" type="button" @click="layoutOpen = false">取消</button>
          <button class="btn primary" type="button" @click="insertLayout">插入布局</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.md-editor {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.md-editor__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.md-editor__modes {
  display: inline-flex;
  padding: 3px;
  border-radius: 10px;
  background: var(--brand-softer);
  border: 1px solid var(--border);
}

.mode-pill {
  border: 0;
  background: transparent;
  color: var(--muted-strong);
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}

.mode-pill:hover {
  color: var(--brand-strong);
}

.mode-pill.active {
  background: #fff;
  color: var(--brand-strong);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(23, 62, 53, 0.12);
}

.md-editor__plain {
  width: 100%;
  min-height: 520px;
  padding: 14px 16px;
  border-radius: 10px;
  border: 1px solid var(--border-strong);
  background: #fff;
  color: var(--text);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 13px;
  line-height: 1.8;
  resize: vertical;
  outline: none;
}

.md-editor__plain:focus {
  border-color: var(--brand);
  box-shadow: 0 0 0 3px var(--brand-soft);
}

.layout-backdrop {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(16, 33, 28, 0.45);
}

.layout-card {
  width: min(620px, 100%);
  max-height: calc(100vh - 64px);
  overflow-y: auto;
  padding: 20px;
  border-radius: 14px;
  background: #fff;
  border: 1px solid var(--border);
  box-shadow: 0 30px 70px rgba(16, 33, 28, 0.24);
}

.layout-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.layout-head h3 {
  margin: 0;
  font-size: 16px;
}

.layout-options {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 10px;
  margin-bottom: 16px;
}

.layout-option {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 12px;
  border-radius: 10px;
  border: 1px solid var(--border-strong);
  background: var(--panel-soft);
  color: var(--text);
  font-size: 13px;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.layout-option strong {
  font-size: 13px;
}

.layout-option small {
  color: var(--muted);
  font-size: 11px;
}

.layout-option:hover {
  border-color: var(--brand);
}

.layout-option.active {
  border-color: var(--brand);
  background: var(--brand-soft);
}

.layout-shape {
  display: grid;
  gap: 3px;
  width: 54px;
  height: 34px;
  padding: 4px;
  border-radius: 6px;
  background: #fff;
  border: 1px solid var(--border);
}

.layout-shape i {
  background: var(--brand-border);
  border-radius: 2px;
}

.shape-left-right,
.shape-right-left {
  grid-template-columns: 1.4fr 1fr;
  grid-template-rows: 1fr 1fr;
}

.shape-left-right i:first-child,
.shape-right-left i:last-child {
  grid-row: span 2;
}

.shape-right-left i:first-child {
  grid-row: 1;
}

.shape-right-left i:nth-child(3) {
  grid-row: span 2;
}

.shape-two {
  grid-template-columns: 1fr 1fr;
}

.shape-three {
  grid-template-columns: 1fr 1fr 1fr;
}

.shape-two i:nth-child(3),
.shape-three i:nth-child(3) {
  display: none;
}

.shape-left-right i:nth-child(3),
.shape-right-left i:nth-child(3) {
  display: none;
}

.layout-slots {
  display: grid;
  gap: 12px;
}

.layout-slot {
  display: grid;
  grid-template-columns: 64px auto 1fr;
  align-items: center;
  gap: 10px;
}

.slot-thumb {
  width: 64px;
  height: 44px;
  border-radius: 8px;
  border: 1px dashed var(--border-strong);
  background: var(--panel-soft);
  display: grid;
  place-items: center;
  overflow: hidden;
  color: var(--muted);
  font-size: 11px;
}

.slot-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.layout-slot input {
  padding: 7px 10px;
  border-radius: 8px;
  border: 1px solid var(--border-strong);
  font-size: 12px;
  color: var(--text);
  outline: none;
}

.layout-slot input:focus {
  border-color: var(--brand);
}

.layout-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 18px;
}
</style>
