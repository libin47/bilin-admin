<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import MarkdownEditor from '@/components/MarkdownEditor.vue'
import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import { uploadImage } from '@/api/upload'
import type { components } from '@/api/schema'
import ImageUrlInput from '@/components/ImageUrlInput.vue'

type AdminGame = components['schemas']['AdminGame']
type AlbumVolume = components['schemas']['AlbumVolume']
type CoverCandidates = components['schemas']['GameCoverCandidates']

type ScoreItemForm = { name: string; score: number; comment: string }

const route = useRoute()
const router = useRouter()

const gameId = computed(() => {
  const raw = route.params.id
  return typeof raw === 'string' && raw ? Number(raw) : null
})

const volumes = ref<AlbumVolume[]>([])
const scoreItems = ref<ScoreItemForm[]>([])
const coverUrl = ref('')
const bannerUrl = ref('')
const saving = ref(false)
const uploading = ref('')
const error = ref('')
const message = ref('')

const candidateOpen = ref(false)
const candidateLoading = ref(false)
const applying = ref(false)
const candidateError = ref('')
const candidateQuery = ref('')
const candidates = ref<CoverCandidates | null>(null)
const selectedCover = ref('')
const selectedBanner = ref('')

const form = reactive({
  name: '',
  score: 0,
  status: 'unfinished' as 'unfinished' | 'playing' | 'wishlist' | 'completed',
  platform: '',
  tags: '',
  sealed_at: '',
  started_at: '',
  playtime_hours: 0,
  volume_id: '' as number | string,
  cover_hash: '',
  banner_hash: '',
  art_query: '',
  review_title: '',
  review_md: '',
})

const playtimeHint = computed(() => {
  const hours = Number(form.playtime_hours) || 0
  if (!hours) return '未记录'
  return `约 ${Math.round(hours * 60)} 分钟`
})

const sourceList = computed(() => [
  { key: 'steam', label: 'Steam 商店', group: candidates.value?.steam },
  { key: 'steamgriddb', label: 'SteamGridDB', group: candidates.value?.steamgriddb },
])

async function loadVolumes() {
  const { data } = await api.GET('/api/v1/admin/volumes', {
    params: { query: { page_size: 100 } },
  })
  volumes.value = (data?.data?.items ?? []) as AlbumVolume[]
}

async function loadGame(id: number) {
  const { data, error: err } = await api.GET('/api/v1/admin/games/{game_id}', {
    params: { path: { game_id: id } },
  })
  if (err || !data?.data) {
    error.value = apiMessage(err)
    return
  }
  const game = data.data as AdminGame
  form.name = game.name ?? ''
  form.score = game.score ?? 0
  form.status = (game.status as 'unfinished' | 'playing' | 'wishlist' | 'completed') ??
    (game.completed ? 'completed' : 'unfinished')
  form.platform = game.platform ?? ''
  form.tags = (game.tags ?? []).join(', ')
  form.sealed_at = game.sealed_at ? game.sealed_at.slice(0, 10) : ''
  form.started_at = game.started_at ? game.started_at.slice(0, 10) : ''
  form.playtime_hours =
    game.playtime_hours ?? Math.round(((game.playtime_minutes ?? 0) / 60) * 100) / 100
  form.volume_id = game.volume_id ?? ''
  form.cover_hash = game.cover_hash ?? ''
  form.banner_hash = game.banner_hash ?? ''
  form.art_query = game.art_query ?? ''
  form.review_title = game.review_title ?? ''
  form.review_md = game.review_md ?? ''
  scoreItems.value = (game.score_items ?? []).map((item) => ({
    name: item.name ?? '',
    score: item.score ?? 0,
    comment: item.comment ?? '',
  }))
  coverUrl.value = game.cover_url ?? ''
  bannerUrl.value = game.banner_url ?? ''
}

async function uploadArt(event: Event, slot: 'cover' | 'banner') {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  uploading.value = slot
  error.value = ''
  try {
    const image = await uploadImage(file, 'content')
    if (slot === 'cover') {
      form.cover_hash = image.hash
      coverUrl.value = image.thumb400 ?? image.url
    } else {
      form.banner_hash = image.hash
      bannerUrl.value = image.url
    }
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '上传失败'
  } finally {
    uploading.value = ''
  }
}

function applyArtUrl(slot: 'cover' | 'banner', url: string) {
  error.value = ''
  if (slot === 'cover') {
    form.cover_hash = url
    coverUrl.value = url
  } else {
    form.banner_hash = url
    bannerUrl.value = url
  }
}

function clearArt(slot: 'cover' | 'banner') {
  if (slot === 'cover') {
    form.cover_hash = ''
    coverUrl.value = ''
  } else {
    form.banner_hash = ''
    bannerUrl.value = ''
  }
}

function addScoreItem() {
  scoreItems.value.push({ name: '', score: 80, comment: '' })
}

function removeScoreItem(index: number) {
  scoreItems.value.splice(index, 1)
}

async function openCandidates() {
  if (!gameId.value) return
  candidateOpen.value = true
  candidateQuery.value = form.art_query || form.name
  candidateError.value = ''
  selectedCover.value = ''
  selectedBanner.value = ''
  candidates.value = null
  await loadCandidates()
}

async function loadCandidates() {
  if (!gameId.value || candidateLoading.value) return
  candidateLoading.value = true
  candidateError.value = ''
  try {
    const { data, error: err } = await api.POST(
      '/api/v1/admin/games/{game_id}/cover-candidates',
      {
        params: { path: { game_id: gameId.value } },
        body: { query: candidateQuery.value.trim() || null },
      },
    )
    if (err) throw new Error(apiMessage(err))
    candidates.value = (data?.data ?? null) as CoverCandidates | null
  } catch (cause) {
    candidateError.value = cause instanceof Error ? cause.message : '抓取候选失败'
  } finally {
    candidateLoading.value = false
  }
}

async function applyCandidates() {
  if (!gameId.value || applying.value) return
  if (!selectedCover.value && !selectedBanner.value) {
    candidateError.value = '请至少选择一张封面或横幅图片'
    return
  }
  applying.value = true
  candidateError.value = ''
  try {
    const { data, error: err } = await api.POST(
      '/api/v1/admin/games/{game_id}/cover-select',
      {
        params: { path: { game_id: gameId.value } },
        body: {
          cover_url: selectedCover.value || null,
          banner_url: selectedBanner.value || null,
        },
      },
    )
    if (err) throw new Error(apiMessage(err))
    candidateOpen.value = false
    await loadGame(gameId.value)
    const updated = data?.data?.updated ?? []
    message.value = `已应用所选图片：${updated.join(' / ') || '无变更'}`
  } catch (cause) {
    candidateError.value = cause instanceof Error ? cause.message : '应用失败'
  } finally {
    applying.value = false
  }
}

function buildPayload() {
  return {
    name: form.name.trim(),
    cover_hash: form.cover_hash || null,
    banner_hash: form.banner_hash || null,
    art_query: form.art_query.trim() || null,
    playtime_minutes: Math.round((Number(form.playtime_hours) || 0) * 60),
    sealed_at: form.sealed_at || null,
    started_at: form.started_at || null,
    score: Number(form.score) || 0,
    status: form.status,
    completed: form.status === 'completed',
    platform: form.platform.trim() || null,
    tags: form.tags
      .split(/[,，\n]/)
      .map((item) => item.trim())
      .filter(Boolean),
    volume_id: form.volume_id ? Number(form.volume_id) : null,
    score_items: scoreItems.value
      .filter((item) => item.name.trim())
      .map((item) => ({
        name: item.name.trim(),
        score: Number(item.score) || 0,
        comment: item.comment.trim() || null,
      })),
    review_title: form.review_title.trim() || null,
    review_md: form.review_md,
  }
}

async function save() {
  if (saving.value) return
  if (!form.name.trim()) {
    error.value = '请填写游戏名称'
    return
  }
  saving.value = true
  error.value = ''
  message.value = ''
  try {
    const body = buildPayload()
    if (gameId.value) {
      const { error: err } = await api.PATCH('/api/v1/admin/games/{game_id}', {
        params: { path: { game_id: gameId.value } },
        body,
      })
      if (err) throw new Error(apiMessage(err))
      await loadGame(gameId.value)
      message.value = '已保存；缺图时后台会自动抓取。'
    } else {
      const { error: err } = await api.POST('/api/v1/admin/games', { body })
      if (err) throw new Error(apiMessage(err))
      await router.push('/games')
    }
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '保存失败'
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  await loadVolumes()
  if (gameId.value) await loadGame(gameId.value)
})
</script>

<template>
  <section>
    <div class="page-bar">
      <div>
        <h1>
          {{ gameId ? '编辑游戏' : '新增游戏' }}
          <Tip text="未上传封面/横幅时，服务端会自动抓取并归档；指定相册卷后图片统一进入该卷。" />
        </h1>
      </div>
      <div>
        <RouterLink class="btn" to="/games">返回列表</RouterLink>
        <button
          v-if="gameId"
          class="btn"
          type="button"
          @click="openCandidates"
        >
          重新抓取封面
        </button>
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
          <label>游戏名称</label>
          <input v-model="form.name" placeholder="如：艾尔登法环" />
        </div>
        <div class="field">
          <label>游玩平台</label>
          <input v-model="form.platform" placeholder="如：PC / PS5 / Switch" />
        </div>
        <div class="field">
          <label>总体评分（0-100）</label>
          <input v-model.number="form.score" type="number" min="0" max="100" />
        </div>
      </div>

      <div class="field-row">
        <div class="field">
          <label>
            启程时间
            <Tip text="开始游玩的时间，与封存时间对应。" />
          </label>
          <input v-model="form.started_at" type="date" />
        </div>
        <div class="field">
          <label>封存时间</label>
          <input v-model="form.sealed_at" type="date" />
        </div>
        <div class="field">
          <label>游戏时长（小时）</label>
          <input v-model.number="form.playtime_hours" type="number" min="0" step="0.1" />
          <p class="hint">{{ playtimeHint }}</p>
        </div>
        <div class="field">
          <label>游戏状态</label>
          <select v-model="form.status">
            <option value="unfinished">弃坑</option>
            <option value="wishlist">想玩</option>
            <option value="playing">游戏中</option>
            <option value="completed">已通关</option>
          </select>
        </div>
      </div>

      <div class="field-row">
        <div class="field">
          <label>类型标签（逗号分隔，自由填写）</label>
          <input v-model="form.tags" placeholder="RPG, 开放世界, 独立游戏" />
        </div>
        <div class="field">
          <label>指定相册卷（可选）</label>
          <select v-model="form.volume_id">
            <option value="">不指定（系统「游戏卷 / 游戏封面卷」）</option>
            <option v-for="volume in volumes" :key="volume.id" :value="volume.id">
              {{ volume.album_name }} / {{ volume.name }}
            </option>
          </select>
        </div>
      </div>
    </div>

    <div class="panel" style="margin-bottom: 16px">
      <div class="field" style="margin-bottom: 12px">
        <label>
          封面搜索关键词（可选）
          <Tip text="留空时用游戏名称搜索；可填英文原名或 Steam AppID（纯数字），Steam 商店抓取优先于 SteamGridDB。" />
        </label>
        <input v-model="form.art_query" placeholder="如：Elden Ring" />
      </div>
      <div class="field-row">
        <div class="field">
          <label>
            封面
            <Tip text="未上传的图片会在保存后由后台自动抓取；也可点击右上角「重新抓取封面」从 Steam 商店与 SteamGridDB 候选中选择后应用。" />
          </label>
          <div class="art-row">
            <img v-if="coverUrl" class="art-preview cover" :src="coverUrl" alt="" />
            <div v-else class="art-empty">未上传</div>
            <div class="art-actions">
              <label class="btn">
                {{ uploading === 'cover' ? '上传中…' : '上传封面' }}
                <input type="file" accept="image/*" hidden @change="uploadArt($event, 'cover')" />
              </label>
              <button class="btn danger" type="button" @click="clearArt('cover')">清除</button>
            </div>
          </div>
          <ImageUrlInput
            placeholder="或粘贴图床封面图片 URL"
            @apply="applyArtUrl('cover', $event)"
          />
        </div>
        <div class="field">
          <label>横幅</label>
          <div class="art-row">
            <img v-if="bannerUrl" class="art-preview banner" :src="bannerUrl" alt="" />
            <div v-else class="art-empty">未上传</div>
            <div class="art-actions">
              <label class="btn">
                {{ uploading === 'banner' ? '上传中…' : '上传横幅' }}
                <input type="file" accept="image/*" hidden @change="uploadArt($event, 'banner')" />
              </label>
              <button class="btn danger" type="button" @click="clearArt('banner')">清除</button>
            </div>
          </div>
          <ImageUrlInput
            placeholder="或粘贴图床横幅图片 URL"
            @apply="applyArtUrl('banner', $event)"
          />
        </div>
      </div>
    </div>

    <div class="panel" style="margin-bottom: 16px">
      <div class="field-row" style="align-items: center">
        <h2 style="margin: 0; font-size: 15px">分项评分</h2>
        <button class="btn" type="button" @click="addScoreItem">添加维度</button>
      </div>
      <p v-if="scoreItems.length === 0" class="muted">还没有分项评分。</p>
      <div v-for="(item, index) in scoreItems" :key="index" class="score-item">
        <input v-model="item.name" class="score-name" placeholder="维度，如：画面" />
        <input v-model.number="item.score" class="score-value" type="number" min="0" max="100" />
        <input v-model="item.comment" placeholder="评语（可选）" />
        <button class="btn danger" type="button" @click="removeScoreItem(index)">删除</button>
      </div>
    </div>

    <div class="panel">
      <div class="field">
        <label>评价标题（可选）</label>
        <input v-model="form.review_title" placeholder="如：今年最沉浸的旅程" />
      </div>
      <div class="field">
        <label>
          评价正文（markdown）
          <Tip text="正文图片走图床，保存时归档进「游戏卷」或指定卷。" />
        </label>
        <MarkdownEditor v-model="form.review_md" />
      </div>
    </div>

    <div v-if="candidateOpen" class="modal-backdrop">
      <div class="modal-card candidate-modal">
        <div class="modal-head">
          <h2>选择封面与横幅</h2>
          <button class="btn" type="button" @click="candidateOpen = false">关闭</button>
        </div>
        <div class="cand-search">
          <div class="field" style="flex: 1">
            <label>
              搜索关键词
              <Tip text="候选图片仅预览不落库；点击图片选择封面 / 横幅，点击「应用所选图片」后仅选中的图片会下载并覆盖现有图片。" />
            </label>
            <input
              v-model="candidateQuery"
              placeholder="游戏名称 / 英文名 / Steam AppID"
              @keydown.enter.prevent="loadCandidates"
            />
          </div>
          <button class="btn" type="button" :disabled="candidateLoading" @click="loadCandidates">
            {{ candidateLoading ? '抓取中…' : '重新抓取候选' }}
          </button>
        </div>
        <p v-if="candidateError" class="error-text">{{ candidateError }}</p>
        <p v-if="candidateLoading" class="muted">正在从 Steam 商店与 SteamGridDB 获取候选…</p>
        <template v-else-if="candidates">
          <div v-for="source in sourceList" :key="source.key" class="cand-source">
            <h3>{{ source.label }}</h3>
            <p
              v-if="!(source.group?.cover?.length || source.group?.banner?.length)"
              class="muted"
            >
              没有获取到候选图片。
            </p>
            <template v-else>
              <div v-if="source.group?.cover?.length" class="cand-section">
                <h4>封面（单击选择）</h4>
                <div class="cand-grid cover-grid">
                  <button
                    v-for="(item, index) in source.group.cover"
                    :key="`cover-${index}`"
                    type="button"
                    class="cand-item"
                    :class="{ active: selectedCover === item.url }"
                    @click="selectedCover = selectedCover === item.url ? '' : (item.url ?? '')"
                  >
                    <img :src="item.url" alt="" loading="lazy" />
                    <span>{{ item.label || '封面' }}</span>
                  </button>
                </div>
              </div>
              <div v-if="source.group?.banner?.length" class="cand-section">
                <h4>横幅（单击选择）</h4>
                <div class="cand-grid banner-grid">
                  <button
                    v-for="(item, index) in source.group.banner"
                    :key="`banner-${index}`"
                    type="button"
                    class="cand-item"
                    :class="{ active: selectedBanner === item.url }"
                    @click="selectedBanner = selectedBanner === item.url ? '' : (item.url ?? '')"
                  >
                    <img :src="item.url" alt="" loading="lazy" />
                    <span>{{ item.label || '横幅' }}</span>
                  </button>
                </div>
              </div>
            </template>
          </div>
        </template>
        <div class="modal-actions">
          <button class="btn" type="button" @click="candidateOpen = false">取消</button>
          <button
            class="btn primary"
            type="button"
            :disabled="applying || candidateLoading"
            @click="applyCandidates"
          >
            {{ applying ? '应用中…' : '应用所选图片' }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.art-row {
  display: flex;
  align-items: flex-end;
  gap: 12px;
}

.art-preview {
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid var(--border-strong);
}

.art-preview.cover {
  width: 96px;
  height: 128px;
}

.art-preview.banner {
  width: 220px;
  height: 92px;
}

.art-empty {
  display: grid;
  place-items: center;
  width: 96px;
  height: 128px;
  border: 1px dashed var(--border-strong);
  border-radius: 8px;
  color: var(--muted);
  font-size: 12px;
}

.art-actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.art-actions .btn {
  text-align: center;
  cursor: pointer;
}

.score-item {
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
}

.score-name {
  width: 140px;
}

.score-value {
  width: 84px;
}

.candidate-modal {
  width: min(960px, 94vw);
  max-width: 960px;
  max-height: 88vh;
  overflow-y: auto;
}

.cand-search {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}

.cand-source {
  margin-top: 14px;
  padding-top: 10px;
  border-top: 1px solid var(--border);
}

.cand-source h3 {
  margin: 0 0 8px;
  font-size: 14px;
}

.cand-section h4 {
  margin: 10px 0 6px;
  font-size: 12px;
  color: var(--muted-strong);
  font-weight: 600;
}

.cand-grid {
  display: grid;
  gap: 10px;
}

.cover-grid {
  grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
}

.banner-grid {
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
}

.cand-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: #fff;
  cursor: pointer;
  text-align: left;
  font-size: 11px;
  color: var(--muted);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.cand-item img {
  width: 100%;
  aspect-ratio: 2 / 3;
  object-fit: cover;
  border-radius: 6px;
  background: var(--panel-soft);
}

.banner-grid .cand-item img {
  aspect-ratio: 16 / 9;
}

.cand-item.active {
  border-color: var(--brand);
  box-shadow: 0 0 0 2px rgba(63, 155, 133, 0.28);
  color: var(--brand-strong);
}
</style>
