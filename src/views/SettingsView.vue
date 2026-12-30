<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'

import ImagePicker from '@/components/ImagePicker.vue'
import Tip from '@/components/Tip.vue'
import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'
import { useAuthStore } from '@/stores/auth'

type AdminSettings = components['schemas']['AdminSettings']
type OwnerSettings = components['schemas']['OwnerSettings']
type SocialWrite = components['schemas']['SocialWrite']
type MapProvider = 'amap' | 'tencent' | 'baidu'

type TabKey =
  | 'owner'
  | 'site'
  | 'modules'
  | 'legal'
  | 'mail'
  | 'comment'
  | 'image'
  | 'map'
  | 'game'

const tabs: { key: TabKey; label: string }[] = [
  { key: 'owner', label: '主人信息' },
  { key: 'site', label: '网站设置' },
  { key: 'modules', label: '模块副标题' },
  { key: 'legal', label: '备案与 SEO' },
  { key: 'mail', label: '邮箱' },
  { key: 'comment', label: '评论' },
  { key: 'image', label: '图床' },
  { key: 'map', label: '地图' },
  { key: 'game', label: '游戏' },
]

const socialPlatforms: { value: SocialWrite['platform']; label: string }[] = [
  { value: 'github', label: 'GitHub' },
  { value: 'qq', label: 'QQ' },
  { value: 'weibo', label: '微博' },
  { value: 'bilibili', label: '哔哩哔哩' },
  { value: 'steam', label: 'Steam' },
  { value: 'twitter', label: 'Twitter' },
  { value: 'x', label: 'X' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'zhihu', label: '知乎' },
  { value: 'douyin', label: '抖音' },
  { value: 'xiaohongshu', label: '小红书' },
  { value: 'email', label: '邮箱' },
  { value: 'website', label: '个人网站' },
]

const auth = useAuthStore()

const settings = ref<AdminSettings | null>(null)
const loading = ref(false)
const loadError = ref('')
const groupError = ref('')
const savingGroup = ref('')
const activeTab = ref<TabKey>('owner')
const toast = ref('')
let toastTimer: number | undefined

const ownerProfile = reactive({
  username: '',
  nickname: '',
  email: '',
  avatar_hash: '',
  avatar_url: '',
  bio: '',
  homepage: '',
})
const socials = ref<SocialWrite[]>([])
const mottos = ref<string[]>([])
const passwordForm = reactive({
  old_password: '',
  new_password: '',
  confirm_password: '',
})

const siteDraft = reactive({
  front_title: '',
  admin_title: '',
  logo_hash: '',
  logo_url: '',
  icon_hash: '',
  icon_url: '',
  login_bg_owner_hash: '',
  login_bg_owner_url: '',
  login_bg_guest_hash: '',
  login_bg_guest_url: '',
  about_default_path: '',
})
const pageOptions = ref<{ path: string; title: string }[]>([])

const legalDraft = reactive({
  icp: '',
  police_record: '',
  copyright: '',
  keywords: '',
  description: '',
})

const moduleDraft = reactive({
  blog_shelf_desc: '',
  game_gallery_desc: '',
  album_gallery_desc: '',
  footprint_gallery_desc: '',
  about_desc: '',
  collection_gallery_desc: '',
  site_gallery_desc: '',
})

const mailDraft = reactive({
  enabled: false,
  host: '',
  port: 465,
  user: '',
  from_addr: '',
  password: '',
  clear_password: false,
  password_set: false,
})
const testTo = ref('')
const testingMail = ref(false)

const commentDraft = reactive({
  enabled: true,
  block_words: '',
  show_region: false,
})

const imageDraft = reactive({
  base_url: '',
})

const mapDraft = reactive({
  provider: 'amap' as MapProvider,
  key: '',
  clear_key: false,
  key_set: false,
})
const testingMap = ref(false)
const mapTestResult = ref('')

const gameDraft = reactive({
  steamgriddb_api_key: '',
  clear_steamgriddb_api_key: false,
  steamgriddb_api_key_set: false,
})

const snapshots = reactive<Record<string, string>>({})

function markSnapshot(key: string, value: unknown) {
  snapshots[key] = JSON.stringify(value)
}

function isDirty(key: string, value: unknown): boolean {
  const saved = snapshots[key]
  return saved !== undefined && saved !== JSON.stringify(value)
}

function ownerProfileState() {
  return {
    username: ownerProfile.username,
    nickname: ownerProfile.nickname,
    email: ownerProfile.email,
    avatar_hash: ownerProfile.avatar_hash,
    bio: ownerProfile.bio,
    homepage: ownerProfile.homepage,
  }
}

function socialsState() {
  return socials.value.map((item) => ({
    platform: item.platform,
    value: item.value,
  }))
}

function siteState() {
  return {
    front_title: siteDraft.front_title,
    admin_title: siteDraft.admin_title,
    logo_hash: siteDraft.logo_hash,
    icon_hash: siteDraft.icon_hash,
    login_bg_owner_hash: siteDraft.login_bg_owner_hash,
    login_bg_guest_hash: siteDraft.login_bg_guest_hash,
    about_default_path: siteDraft.about_default_path,
  }
}

function legalState() {
  return {
    icp: legalDraft.icp,
    police_record: legalDraft.police_record,
    copyright: legalDraft.copyright,
    keywords: legalDraft.keywords,
    description: legalDraft.description,
  }
}

function moduleState() {
  return {
    blog_shelf_desc: moduleDraft.blog_shelf_desc,
    game_gallery_desc: moduleDraft.game_gallery_desc,
    album_gallery_desc: moduleDraft.album_gallery_desc,
    footprint_gallery_desc: moduleDraft.footprint_gallery_desc,
    about_desc: moduleDraft.about_desc,
    collection_gallery_desc: moduleDraft.collection_gallery_desc,
    site_gallery_desc: moduleDraft.site_gallery_desc,
  }
}

function mailState() {
  return {
    enabled: mailDraft.enabled,
    host: mailDraft.host,
    port: Number(mailDraft.port) || 0,
    user: mailDraft.user,
    from_addr: mailDraft.from_addr,
    password: mailDraft.password,
    clear_password: mailDraft.clear_password,
  }
}

function commentState() {
  return {
    enabled: commentDraft.enabled,
    block_words: commentDraft.block_words,
    show_region: commentDraft.show_region,
  }
}

function imageState() {
  return { base_url: imageDraft.base_url }
}

function mapState() {
  return {
    provider: mapDraft.provider,
    key: mapDraft.key,
    clear_key: mapDraft.clear_key,
  }
}

function gameState() {
  return {
    steamgriddb_api_key: gameDraft.steamgriddb_api_key,
    clear_steamgriddb_api_key: gameDraft.clear_steamgriddb_api_key,
  }
}

const dirty = computed<Record<TabKey, boolean>>(() => ({
  owner:
    isDirty('ownerProfile', ownerProfileState()) ||
    isDirty('socials', socialsState()) ||
    isDirty('mottos', mottos.value),
  site: isDirty('site', siteState()),
  modules: isDirty('modules', moduleState()),
  legal: isDirty('legal', legalState()),
  mail: isDirty('mail', mailState()),
  comment: isDirty('comment', commentState()),
  image: isDirty('image', imageState()),
  map: isDirty('map', mapState()),
  game: isDirty('game', gameState()),
}))

const anyDirty = computed(() => Object.values(dirty.value).some(Boolean))

function captureOwner() {
  markSnapshot('ownerProfile', ownerProfileState())
  markSnapshot('socials', socialsState())
  markSnapshot('mottos', mottos.value)
}

function captureAll() {
  captureOwner()
  markSnapshot('site', siteState())
  markSnapshot('modules', moduleState())
  markSnapshot('legal', legalState())
  markSnapshot('mail', mailState())
  markSnapshot('comment', commentState())
  markSnapshot('image', imageState())
  markSnapshot('map', mapState())
  markSnapshot('game', gameState())
}

function notify(message: string) {
  toast.value = message
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toast.value = ''
  }, 2600)
}

function applyOwner(owner: OwnerSettings) {
  ownerProfile.username = owner.username ?? ''
  ownerProfile.nickname = owner.nickname ?? ''
  ownerProfile.email = owner.email ?? ''
  ownerProfile.avatar_hash = owner.avatar_hash ?? ''
  ownerProfile.avatar_url = owner.avatar_url ?? ''
  ownerProfile.bio = owner.bio ?? ''
  ownerProfile.homepage = owner.homepage ?? ''
  socials.value = (owner.socials ?? []).map((item) => ({
    platform: item.platform as SocialWrite['platform'],
    value: item.value ?? '',
  }))
  mottos.value = [...(owner.mottos ?? [])]
  if (settings.value) settings.value.owner = owner
  captureOwner()
}

function applySite(site: NonNullable<AdminSettings['site']>) {
  siteDraft.front_title = site.front_title ?? ''
  siteDraft.admin_title = site.admin_title ?? ''
  siteDraft.logo_hash = site.logo_hash ?? ''
  siteDraft.logo_url = site.logo_url ?? ''
  siteDraft.icon_hash = site.icon_hash ?? ''
  siteDraft.icon_url = site.icon_url ?? ''
  siteDraft.login_bg_owner_hash = site.login_bg_owner_hash ?? ''
  siteDraft.login_bg_owner_url = site.login_bg_owner_url ?? ''
  siteDraft.login_bg_guest_hash = site.login_bg_guest_hash ?? ''
  siteDraft.login_bg_guest_url = site.login_bg_guest_url ?? ''
  siteDraft.about_default_path = site.about_default_path ?? ''
  legalDraft.icp = site.icp ?? ''
  legalDraft.police_record = site.police_record ?? ''
  legalDraft.copyright = site.copyright ?? ''
  moduleDraft.blog_shelf_desc = site.blog_shelf_desc ?? ''
  moduleDraft.game_gallery_desc = site.game_gallery_desc ?? ''
  moduleDraft.album_gallery_desc = site.album_gallery_desc ?? ''
  moduleDraft.footprint_gallery_desc = site.footprint_gallery_desc ?? ''
  moduleDraft.about_desc = site.about_desc ?? ''
  moduleDraft.collection_gallery_desc = site.collection_gallery_desc ?? ''
  moduleDraft.site_gallery_desc = site.site_gallery_desc ?? ''
  if (settings.value) settings.value.site = site
}

function applySettings(data: AdminSettings) {
  applyOwner(data.owner ?? {})
  applySite(data.site ?? {})
  legalDraft.keywords = data.seo?.keywords ?? ''
  legalDraft.description = data.seo?.description ?? ''
  mailDraft.enabled = Boolean(data.mail?.enabled)
  mailDraft.host = data.mail?.host ?? ''
  mailDraft.port = data.mail?.port ?? 465
  mailDraft.user = data.mail?.user ?? ''
  mailDraft.from_addr = data.mail?.from_addr ?? ''
  mailDraft.password = ''
  mailDraft.clear_password = false
  mailDraft.password_set = Boolean(data.mail?.password_set)
  commentDraft.enabled = Boolean(data.comment?.enabled)
  commentDraft.block_words = data.comment?.block_words ?? ''
  commentDraft.show_region = Boolean(data.comment?.show_region)
  imageDraft.base_url = data.image?.base_url ?? ''
  mapDraft.provider = (data.map?.provider as MapProvider) ?? 'amap'
  mapDraft.key = ''
  mapDraft.clear_key = false
  mapDraft.key_set = Boolean(data.map?.key_set)
  gameDraft.steamgriddb_api_key = ''
  gameDraft.clear_steamgriddb_api_key = false
  gameDraft.steamgriddb_api_key_set = Boolean(data.game?.steamgriddb_api_key_set)
  settings.value = data
  captureAll()
}

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const { data, error } = await api.GET('/api/v1/admin/settings')
    if (error) throw new Error(apiMessage(error))
    if (!data?.data) throw new Error('配置数据为空')
    applySettings(data.data)
    const pagesResult = await api.GET('/api/v1/pages')
    pageOptions.value = (pagesResult.data?.data ?? []).map((row) => ({
      path: row.path ?? '',
      title: row.title ?? '',
    }))
  } catch (cause) {
    loadError.value = cause instanceof Error ? cause.message : '加载配置失败'
  } finally {
    loading.value = false
  }
}

function switchTab(key: TabKey) {
  if (key === activeTab.value) return
  if (
    dirty.value[activeTab.value] &&
    !window.confirm('当前分组有未保存的修改，切换后将丢失，确定继续？')
  ) {
    return
  }
  activeTab.value = key
  groupError.value = ''
}

function errorMessage(cause: unknown, fallback: string) {
  return cause instanceof Error ? cause.message : fallback
}

async function saveOwnerProfile() {
  if (savingGroup.value) return
  savingGroup.value = 'owner-profile'
  groupError.value = ''
  try {
    if (!ownerProfile.nickname.trim()) throw new Error('昵称不能为空')
    if (!ownerProfile.email.trim()) throw new Error('邮箱不能为空')
    const { data, error } = await api.PATCH('/api/v1/admin/owner', {
      body: {
        username: ownerProfile.username.trim() || null,
        nickname: ownerProfile.nickname.trim(),
        email: ownerProfile.email.trim(),
        avatar_hash: ownerProfile.avatar_hash || null,
        bio: ownerProfile.bio.trim() || null,
        homepage: ownerProfile.homepage.trim() || null,
      },
    })
    if (error) throw new Error(apiMessage(error))
    if (data?.data) applyOwner(data.data)
    await auth.fetchMe()
    notify('主人资料已保存')
  } catch (cause) {
    groupError.value = errorMessage(cause, '保存主人资料失败')
  } finally {
    savingGroup.value = ''
  }
}

async function saveSocials() {
  if (savingGroup.value) return
  savingGroup.value = 'owner-socials'
  groupError.value = ''
  try {
    for (const item of socials.value) {
      if (!item.value.trim()) throw new Error('社交账号内容不能为空')
    }
    const { data, error } = await api.PUT('/api/v1/admin/owner/socials', {
      body: {
        socials: socials.value.map((item) => ({
          platform: item.platform,
          value: item.value.trim(),
        })),
      },
    })
    if (error) throw new Error(apiMessage(error))
    if (data?.data) applyOwner(data.data)
    notify('社交账号已保存')
  } catch (cause) {
    groupError.value = errorMessage(cause, '保存社交账号失败')
  } finally {
    savingGroup.value = ''
  }
}

async function saveMottos() {
  if (savingGroup.value) return
  savingGroup.value = 'owner-mottos'
  groupError.value = ''
  try {
    for (const item of mottos.value) {
      if (!item.trim()) throw new Error('寄语内容不能为空')
    }
    const { data, error } = await api.PUT('/api/v1/admin/owner/mottos', {
      body: { mottos: mottos.value.map((item) => item.trim()) },
    })
    if (error) throw new Error(apiMessage(error))
    if (data?.data) applyOwner(data.data)
    notify('寄语已保存')
  } catch (cause) {
    groupError.value = errorMessage(cause, '保存寄语失败')
  } finally {
    savingGroup.value = ''
  }
}

async function changePassword() {
  if (savingGroup.value) return
  groupError.value = ''
  if (!passwordForm.old_password) {
    groupError.value = '请填写旧密码'
    return
  }
  if (passwordForm.new_password.length < 8) {
    groupError.value = '新密码至少 8 位'
    return
  }
  if (passwordForm.new_password !== passwordForm.confirm_password) {
    groupError.value = '两次输入的新密码不一致'
    return
  }
  savingGroup.value = 'owner-password'
  try {
    const { error } = await api.POST('/api/v1/admin/owner/password', {
      body: {
        old_password: passwordForm.old_password,
        new_password: passwordForm.new_password,
      },
    })
    if (error) throw new Error(apiMessage(error))
    passwordForm.old_password = ''
    passwordForm.new_password = ''
    passwordForm.confirm_password = ''
    notify('密码已修改，当前会话保持登录')
  } catch (cause) {
    groupError.value = errorMessage(cause, '修改密码失败')
  } finally {
    savingGroup.value = ''
  }
}

function addSocial() {
  socials.value.push({ platform: 'github', value: '' })
}

function removeSocial(index: number) {
  socials.value.splice(index, 1)
}

function moveSocial(index: number, delta: number) {
  const target = index + delta
  if (target < 0 || target >= socials.value.length) return
  const [item] = socials.value.splice(index, 1)
  if (!item) return
  socials.value.splice(target, 0, item)
}

function addMotto() {
  mottos.value.push('')
}

function removeMotto(index: number) {
  mottos.value.splice(index, 1)
}

function moveMotto(index: number, delta: number) {
  const target = index + delta
  if (target < 0 || target >= mottos.value.length) return
  const [item] = mottos.value.splice(index, 1)
  if (item === undefined) return
  mottos.value.splice(target, 0, item)
}

async function saveSite() {
  if (savingGroup.value) return
  savingGroup.value = 'site'
  groupError.value = ''
  try {
    if (!siteDraft.front_title.trim()) throw new Error('前台标题不能为空')
    if (!siteDraft.admin_title.trim()) throw new Error('后台标题不能为空')
    const { data, error } = await api.PUT('/api/v1/admin/settings/site', {
      body: {
        front_title: siteDraft.front_title.trim(),
        admin_title: siteDraft.admin_title.trim(),
        logo_hash: siteDraft.logo_hash || null,
        icon_hash: siteDraft.icon_hash || null,
        login_bg_owner_hash: siteDraft.login_bg_owner_hash || null,
        login_bg_guest_hash: siteDraft.login_bg_guest_hash || null,
        about_default_path: siteDraft.about_default_path || '',
      },
    })
    if (error) throw new Error(apiMessage(error))
    if (data?.data) applySite(data.data)
    markSnapshot('site', siteState())
    window.dispatchEvent(new Event('bilin:site-config'))
    notify('网站设置已保存')
  } catch (cause) {
    groupError.value = errorMessage(cause, '保存网站设置失败')
  } finally {
    savingGroup.value = ''
  }
}

async function saveModules() {
  if (savingGroup.value) return
  savingGroup.value = 'modules'
  groupError.value = ''
  try {
    const result = await api.PUT('/api/v1/admin/settings/site', {
      body: {
        blog_shelf_desc: moduleDraft.blog_shelf_desc.trim(),
        game_gallery_desc: moduleDraft.game_gallery_desc.trim(),
        album_gallery_desc: moduleDraft.album_gallery_desc.trim(),
        footprint_gallery_desc: moduleDraft.footprint_gallery_desc.trim(),
        about_desc: moduleDraft.about_desc.trim(),
        collection_gallery_desc: moduleDraft.collection_gallery_desc.trim(),
        site_gallery_desc: moduleDraft.site_gallery_desc.trim(),
      },
    })
    if (result.error) throw new Error(apiMessage(result.error))
    if (result.data?.data && settings.value) {
      settings.value.site = result.data.data
    }
    markSnapshot('modules', moduleState())
    window.dispatchEvent(new Event('bilin:site-config'))
    notify('模块副标题已保存')
  } catch (cause) {
    groupError.value = errorMessage(cause, '保存模块副标题失败')
  } finally {
    savingGroup.value = ''
  }
}

async function saveLegal() {
  if (savingGroup.value) return
  savingGroup.value = 'legal'
  groupError.value = ''
  try {
    const siteResult = await api.PUT('/api/v1/admin/settings/site', {
      body: {
        icp: legalDraft.icp.trim(),
        police_record: legalDraft.police_record.trim(),
        copyright: legalDraft.copyright.trim(),
      },
    })
    if (siteResult.error) throw new Error(apiMessage(siteResult.error))
    if (siteResult.data?.data && settings.value) {
      settings.value.site = siteResult.data.data
    }
    const seoResult = await api.PUT('/api/v1/admin/settings/seo', {
      body: {
        keywords: legalDraft.keywords.trim(),
        description: legalDraft.description.trim(),
      },
    })
    if (seoResult.error) throw new Error(apiMessage(seoResult.error))
    if (seoResult.data?.data && settings.value) {
      settings.value.seo = seoResult.data.data
    }
    markSnapshot('legal', legalState())
    window.dispatchEvent(new Event('bilin:site-config'))
    notify('备案与 SEO 已保存')
  } catch (cause) {
    groupError.value = errorMessage(cause, '保存备案与 SEO 失败')
  } finally {
    savingGroup.value = ''
  }
}

async function saveMail() {
  if (savingGroup.value) return
  savingGroup.value = 'mail'
  groupError.value = ''
  try {
    const port = Number(mailDraft.port)
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error('SMTP 端口必须在 1–65535 之间')
    }
    const { data, error } = await api.PUT('/api/v1/admin/settings/mail', {
      body: {
        enabled: mailDraft.enabled,
        host: mailDraft.host.trim(),
        port,
        user: mailDraft.user.trim(),
        from_addr: mailDraft.from_addr.trim() || null,
        ...(mailDraft.password ? { password: mailDraft.password } : {}),
        ...(mailDraft.clear_password ? { clear_password: true } : {}),
      },
    })
    if (error) throw new Error(apiMessage(error))
    if (data?.data) {
      mailDraft.enabled = Boolean(data.data.enabled)
      mailDraft.host = data.data.host ?? ''
      mailDraft.port = data.data.port ?? 465
      mailDraft.user = data.data.user ?? ''
      mailDraft.from_addr = data.data.from_addr ?? ''
      mailDraft.password_set = Boolean(data.data.password_set)
      mailDraft.password = ''
      mailDraft.clear_password = false
      if (settings.value) settings.value.mail = data.data
    }
    markSnapshot('mail', mailState())
    notify('邮箱设置已保存')
  } catch (cause) {
    groupError.value = errorMessage(cause, '保存邮箱设置失败')
  } finally {
    savingGroup.value = ''
  }
}

async function testMail() {
  if (testingMail.value) return
  testingMail.value = true
  groupError.value = ''
  try {
    const { data, error } = await api.POST('/api/v1/admin/settings/mail/test', {
      body: { to: testTo.value.trim() || null },
    })
    if (error) throw new Error(apiMessage(error))
    notify(`测试邮件已发送至 ${data?.data?.to ?? '主人邮箱'}`)
  } catch (cause) {
    groupError.value = errorMessage(cause, '测试邮件发送失败')
  } finally {
    testingMail.value = false
  }
}

async function saveComment() {
  if (savingGroup.value) return
  savingGroup.value = 'comment'
  groupError.value = ''
  try {
    const { data, error } = await api.PUT('/api/v1/admin/settings/comment', {
      body: {
        enabled: commentDraft.enabled,
        block_words: commentDraft.block_words,
        show_region: commentDraft.show_region,
      },
    })
    if (error) throw new Error(apiMessage(error))
    if (data?.data) {
      commentDraft.enabled = Boolean(data.data.enabled)
      commentDraft.block_words = data.data.block_words ?? ''
      commentDraft.show_region = Boolean(data.data.show_region)
      if (settings.value) settings.value.comment = data.data
    }
    markSnapshot('comment', commentState())
    notify('评论设置已保存')
  } catch (cause) {
    groupError.value = errorMessage(cause, '保存评论设置失败')
  } finally {
    savingGroup.value = ''
  }
}

async function saveImage() {
  if (savingGroup.value) return
  savingGroup.value = 'image'
  groupError.value = ''
  try {
    const { data, error } = await api.PUT('/api/v1/admin/settings/image', {
      body: { base_url: imageDraft.base_url.trim() },
    })
    if (error) throw new Error(apiMessage(error))
    if (data?.data) {
      imageDraft.base_url = data.data.base_url ?? ''
      if (settings.value) settings.value.image = data.data
    }
    markSnapshot('image', imageState())
    notify('图床设置已保存')
  } catch (cause) {
    groupError.value = errorMessage(cause, '保存图床设置失败')
  } finally {
    savingGroup.value = ''
  }
}

async function saveMap() {
  if (savingGroup.value) return
  savingGroup.value = 'map'
  groupError.value = ''
  try {
    const { data, error } = await api.PUT('/api/v1/admin/settings/map', {
      body: {
        provider: mapDraft.provider,
        ...(mapDraft.key ? { key: mapDraft.key } : {}),
        ...(mapDraft.clear_key ? { clear_key: true } : {}),
      },
    })
    if (error) throw new Error(apiMessage(error))
    if (data?.data) {
      mapDraft.provider = (data.data.provider as MapProvider) ?? 'amap'
      mapDraft.key_set = Boolean(data.data.key_set)
      mapDraft.key = ''
      mapDraft.clear_key = false
      if (settings.value) settings.value.map = data.data
    }
    markSnapshot('map', mapState())
    mapTestResult.value = ''
    notify('地图设置已保存')
  } catch (cause) {
    groupError.value = errorMessage(cause, '保存地图设置失败')
  } finally {
    savingGroup.value = ''
  }
}

async function testMap() {
  if (testingMap.value) return
  testingMap.value = true
  groupError.value = ''
  mapTestResult.value = ''
  try {
    const { data, error } = await api.POST('/api/v1/admin/settings/map/test', {
      body: { keyword: '北京' },
    })
    if (error) throw new Error(apiMessage(error))
    const provider = data?.data?.provider ?? mapDraft.provider
    const sample = data?.data?.sample as { name?: string | null } | null | undefined
    const sampleName = sample?.name ?? data?.data?.keyword ?? '北京'
    mapTestResult.value = `连通成功：${provider} 返回「${sampleName}」`
    notify('地图服务连通性测试通过')
  } catch (cause) {
    const message = errorMessage(cause, '地图服务连通性测试失败')
    mapTestResult.value = `测试失败：${message}`
    groupError.value = message
  } finally {
    testingMap.value = false
  }
}

async function saveGame() {
  if (savingGroup.value) return
  savingGroup.value = 'game'
  groupError.value = ''
  try {
    const { data, error } = await api.PUT('/api/v1/admin/settings/game', {
      body: {
        ...(gameDraft.steamgriddb_api_key
          ? { steamgriddb_api_key: gameDraft.steamgriddb_api_key }
          : {}),
        ...(gameDraft.clear_steamgriddb_api_key
          ? { clear_steamgriddb_api_key: true }
          : {}),
      },
    })
    if (error) throw new Error(apiMessage(error))
    if (data?.data) {
      gameDraft.steamgriddb_api_key_set = Boolean(data.data.steamgriddb_api_key_set)
      gameDraft.steamgriddb_api_key = ''
      gameDraft.clear_steamgriddb_api_key = false
      if (settings.value) settings.value.game = data.data
    }
    markSnapshot('game', gameState())
    notify('游戏设置已保存')
  } catch (cause) {
    groupError.value = errorMessage(cause, '保存游戏设置失败')
  } finally {
    savingGroup.value = ''
  }
}

function handleBeforeUnload(event: BeforeUnloadEvent) {
  if (!anyDirty.value) return
  event.preventDefault()
  event.returnValue = ''
}

onBeforeRouteLeave(() => {
  if (!anyDirty.value) return true
  return window.confirm('当前有未保存的修改，确定离开设定页？')
})

onMounted(() => {
  window.addEventListener('beforeunload', handleBeforeUnload)
  void load()
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload)
  window.clearTimeout(toastTimer)
})
</script>

<template>
  <section class="settings">
    <div class="page-bar">
      <div>
        <h1>设定</h1>
      </div>
      <button class="btn" type="button" :disabled="loading" @click="load">
        {{ loading ? '加载中…' : '重新加载' }}
      </button>
    </div>

    <div v-if="toast" class="toast" role="status">{{ toast }}</div>

    <div v-if="loadError" class="panel error-panel">
      <p class="error-text">{{ loadError }}</p>
      <button class="btn" type="button" @click="load">重试</button>
    </div>

    <div v-else-if="loading && !settings" class="panel">
      <p class="muted">正在加载配置…</p>
    </div>

    <template v-else-if="settings">
      <div class="tabs" role="tablist">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          class="tab"
          :class="{ active: activeTab === tab.key }"
          type="button"
          role="tab"
          :aria-selected="activeTab === tab.key"
          @click="switchTab(tab.key)"
        >
          {{ tab.label }}
          <span v-if="dirty[tab.key]" class="dirty-dot" title="有未保存修改" />
        </button>
      </div>

      <p v-if="groupError" class="error-text group-error">{{ groupError }}</p>

      <!-- 主人信息 -->
      <div v-if="activeTab === 'owner'" class="groups">
        <div class="panel">
          <h2>基础资料</h2>
          <div class="avatar-row">
            <ImagePicker
              v-model:hash="ownerProfile.avatar_hash"
              v-model:url="ownerProfile.avatar_url"
              label="主人头像"
              purpose="avatar"
              aspect="1 / 1"
              rounded
              hint="头像上传后自动归档至系统相册「主人头像卷」"
            />
            <div class="avatar-fields">
              <div class="field-row">
                <div class="field">
                  <label>用户名</label>
                  <input v-model="ownerProfile.username" maxlength="32" placeholder="2–32 位字母、数字、下划线或连字符" />
                </div>
                <div class="field">
                  <label>昵称</label>
                  <input v-model="ownerProfile.nickname" maxlength="32" />
                </div>
              </div>
              <div class="field-row">
                <div class="field">
                  <label>邮箱</label>
                  <input v-model="ownerProfile.email" type="email" />
                </div>
                <div class="field">
                  <label>个人主页</label>
                  <input v-model="ownerProfile.homepage" placeholder="https://" />
                </div>
              </div>
            </div>
          </div>
          <div class="field">
            <label>个人介绍</label>
            <textarea v-model="ownerProfile.bio" rows="4" maxlength="500" />
          </div>
          <div class="form-actions">
            <button class="btn primary" type="button" :disabled="savingGroup === 'owner-profile'" @click="saveOwnerProfile">
              {{ savingGroup === 'owner-profile' ? '保存中…' : '保存主人资料' }}
            </button>
          </div>
        </div>

        <div class="panel">
          <h2>
            社交平台
            <Tip text="支持 GitHub、QQ、微博、哔哩哔哩、Steam 等平台，列表顺序即展示顺序。" />
          </h2>
          <div v-if="socials.length === 0" class="muted">还没有社交账号。</div>
          <div v-for="(item, index) in socials" :key="index" class="list-row">
            <select v-model="item.platform">
              <option v-for="platform in socialPlatforms" :key="platform.value" :value="platform.value">
                {{ platform.label }}
              </option>
            </select>
            <input v-model="item.value" placeholder="账号或主页地址" maxlength="255" />
            <button class="btn" type="button" :disabled="index === 0" title="上移" @click="moveSocial(index, -1)">↑</button>
            <button class="btn" type="button" :disabled="index === socials.length - 1" title="下移" @click="moveSocial(index, 1)">↓</button>
            <button class="btn danger" type="button" @click="removeSocial(index)">删除</button>
          </div>
          <div class="form-actions">
            <button class="btn" type="button" :disabled="socials.length >= 20" @click="addSocial">添加社交账号</button>
            <button class="btn primary" type="button" :disabled="savingGroup === 'owner-socials'" @click="saveSocials">
              {{ savingGroup === 'owner-socials' ? '保存中…' : '保存社交账号' }}
            </button>
          </div>
        </div>

        <div class="panel">
          <h2>
            寄语
            <Tip text="前台首页会随机展示一条寄语。" />
          </h2>
          <div v-if="mottos.length === 0" class="muted">还没有寄语。</div>
          <div v-for="(item, index) in mottos" :key="index" class="list-row">
            <input v-model="mottos[index]" placeholder="写一句寄语" maxlength="120" />
            <button class="btn" type="button" :disabled="index === 0" title="上移" @click="moveMotto(index, -1)">↑</button>
            <button class="btn" type="button" :disabled="index === mottos.length - 1" title="下移" @click="moveMotto(index, 1)">↓</button>
            <button class="btn danger" type="button" @click="removeMotto(index)">删除</button>
          </div>
          <div class="form-actions">
            <button class="btn" type="button" :disabled="mottos.length >= 20" @click="addMotto">添加寄语</button>
            <button class="btn primary" type="button" :disabled="savingGroup === 'owner-mottos'" @click="saveMottos">
              {{ savingGroup === 'owner-mottos' ? '保存中…' : '保存寄语' }}
            </button>
          </div>
        </div>

        <div class="panel">
          <h2>
            修改密码
            <Tip text="修改密码后当前后台会话仍保持登录。忘记密码时，可在前台登录页通过邮箱重置密码（需先启用邮箱服务）。" />
          </h2>
          <div class="field-row">
            <div class="field">
              <label>旧密码</label>
              <input v-model="passwordForm.old_password" type="password" autocomplete="current-password" />
            </div>
            <div class="field">
              <label>新密码（至少 8 位）</label>
              <input v-model="passwordForm.new_password" type="password" autocomplete="new-password" />
            </div>
            <div class="field">
              <label>确认新密码</label>
              <input v-model="passwordForm.confirm_password" type="password" autocomplete="new-password" />
            </div>
          </div>
          <div class="form-actions">
            <button class="btn primary" type="button" :disabled="savingGroup === 'owner-password'" @click="changePassword">
              {{ savingGroup === 'owner-password' ? '提交中…' : '修改密码' }}
            </button>
          </div>
        </div>
      </div>

      <!-- 网站设置 -->
      <div v-if="activeTab === 'site'" class="groups">
        <div class="panel">
          <h2>标题与品牌</h2>
          <div class="field-row">
            <div class="field">
              <label>前台标题</label>
              <input v-model="siteDraft.front_title" maxlength="60" />
            </div>
            <div class="field">
              <label>后台标题</label>
              <input v-model="siteDraft.admin_title" maxlength="60" />
            </div>
          </div>

          <div class="preview-card">
            <div class="preview-brand">
              <img v-if="siteDraft.logo_url" :src="siteDraft.logo_url" alt="平台 Logo" class="preview-logo" />
              <span v-else class="preview-mark">B</span>
              <strong>{{ siteDraft.admin_title || 'Bilin 管理后台' }}</strong>
            </div>
            <div class="preview-line">
              浏览器标题预览：{{ siteDraft.front_title || '前台标题' }} · {{ siteDraft.admin_title || '后台标题' }}
            </div>
          </div>

          <div class="picker-grid">
            <div class="field">
              <label>平台 Logo</label>
              <ImagePicker v-model:hash="siteDraft.logo_hash" v-model:url="siteDraft.logo_url" label="平台 Logo" purpose="system" aspect="16 / 9" />
            </div>
            <div class="field">
              <label>浏览器标题 Logo / favicon</label>
              <ImagePicker v-model:hash="siteDraft.icon_hash" v-model:url="siteDraft.icon_url" label="浏览器图标" purpose="system" aspect="1 / 1" hint="建议使用正方形小尺寸图片" />
            </div>
            <div class="field">
              <label>主人登录背景</label>
              <ImagePicker v-model:hash="siteDraft.login_bg_owner_hash" v-model:url="siteDraft.login_bg_owner_url" label="主人登录背景" purpose="system" aspect="16 / 9" />
            </div>
            <div class="field">
              <label>游客登录背景</label>
              <ImagePicker v-model:hash="siteDraft.login_bg_guest_hash" v-model:url="siteDraft.login_bg_guest_url" label="游客登录背景" purpose="system" aspect="16 / 9" />
            </div>
          </div>

          <div class="field-row">
            <div class="field">
              <label>
                默认关于页（导航中「关于」的跳转目标）
                <Tip text="未设置或所选页面不存在时，导航中的「关于」默认跳到 /about 总览页。" />
              </label>
              <select v-model="siteDraft.about_default_path">
                <option value="">不设置（跳转 /about 总览页）</option>
                <option v-for="page in pageOptions" :key="page.path" :value="page.path">
                  {{ page.title }}（/about/{{ page.path }}）
                </option>
              </select>
            </div>
          </div>

          <div class="form-actions">
            <button class="btn primary" type="button" :disabled="savingGroup === 'site'" @click="saveSite">
              {{ savingGroup === 'site' ? '保存中…' : '保存网站设置' }}
            </button>
          </div>
        </div>
      </div>

      <!-- 模块副标题 -->
      <div v-if="activeTab === 'modules'" class="groups">
        <div class="panel">
          <h2>模块副标题</h2>
          <div class="field">
            <label>
              随笔书架副标题
              <Tip text="显示在前端「随笔书架」标题下方，留空时使用默认文案。" />
            </label>
            <input v-model="moduleDraft.blog_shelf_desc" maxlength="100" placeholder="每本书是一段时光，翻开目录，挑一篇读读。" />
          </div>
          <div class="field">
            <label>
              游戏展副标题
              <Tip text="显示在前端「游戏展」标题下方，留空时使用默认文案。" />
            </label>
            <input v-model="moduleDraft.game_gallery_desc" maxlength="100" placeholder="正在玩的排在前面，其余按封存时间、启程时间倒序陈列。" />
          </div>
          <div class="field">
            <label>
              相册总览副标题
              <Tip text="显示在前端「相册」标题下方，留空时使用默认文案。" />
            </label>
            <input v-model="moduleDraft.album_gallery_desc" maxlength="100" placeholder="一册一卷，都是走过的光景。" />
          </div>
          <div class="field">
            <label>
              足迹总览副标题
              <Tip text="显示在前端「足迹」总览标题下方，留空时使用默认文案。" />
            </label>
            <input v-model="moduleDraft.footprint_gallery_desc" maxlength="100" placeholder="海图上被涂色的地方，都是住过或路过的地方。" />
          </div>
          <div class="field">
            <label>
              关于页副标题
              <Tip text="显示在前端 /about 总览页标题下方。" />
            </label>
            <input v-model="moduleDraft.about_desc" maxlength="100" placeholder="关于这片麦田、关于我，以及一些想说的话。" />
          </div>
          <div class="field">
            <label>
              收藏总览副标题
              <Tip text="显示在前端「奇珍异宝」标题下方。" />
            </label>
            <input v-model="moduleDraft.collection_gallery_desc" maxlength="100" placeholder="收藏的其他网站的好东西，散落在各处。" />
          </div>
          <div class="field">
            <label>
              站点总览副标题
              <Tip text="显示在前端「我的站点」标题下方。" />
            </label>
            <input v-model="moduleDraft.site_gallery_desc" maxlength="100" placeholder="我的其他站点，各自生长。" />
          </div>
          <div class="form-actions">
            <button class="btn primary" type="button" :disabled="savingGroup === 'modules'" @click="saveModules">
              {{ savingGroup === 'modules' ? '保存中…' : '保存模块副标题' }}
            </button>
          </div>
        </div>
      </div>

      <!-- 备案与 SEO -->
      <div v-if="activeTab === 'legal'" class="groups">
        <div class="panel">
          <h2>备案信息</h2>
          <div class="field-row">
            <div class="field">
              <label>ICP 备案号</label>
              <input v-model="legalDraft.icp" maxlength="100" placeholder="例如：京ICP备xxxxxxxx号" />
            </div>
            <div class="field">
              <label>网安备案号</label>
              <input v-model="legalDraft.police_record" maxlength="100" placeholder="例如：京公网安备xxxxxxxx号" />
            </div>
            <div class="field">
              <label>
                版权信息
                <Tip text="显示在前端页脚，留空时自动使用「© 当前年份 站点标题」。" />
              </label>
              <input v-model="legalDraft.copyright" maxlength="100" placeholder="例如：© 2026 守望者的麦田" />
            </div>
          </div>
        </div>
        <div class="panel">
          <h2>SEO 设置</h2>
          <div class="field">
            <label>关键词（逗号分隔）</label>
            <input v-model="legalDraft.keywords" maxlength="300" placeholder="博客, 麦田, 记录" />
          </div>
          <div class="field">
            <label>默认站点描述</label>
            <textarea v-model="legalDraft.description" rows="3" maxlength="500" />
          </div>
          <div class="form-actions">
            <button class="btn primary" type="button" :disabled="savingGroup === 'legal'" @click="saveLegal">
              {{ savingGroup === 'legal' ? '保存中…' : '保存备案与 SEO' }}
            </button>
          </div>
        </div>
      </div>

      <!-- 邮箱 -->
      <div v-if="activeTab === 'mail'" class="groups">
        <div class="panel">
          <h2>SMTP 邮箱</h2>
          <label class="switch-row">
            <input v-model="mailDraft.enabled" type="checkbox" />
            <span>启用邮箱服务（注册验证码、密码重置与提醒邮件）</span>
          </label>
          <div class="field-row">
            <div class="field">
              <label>SMTP 主机</label>
              <input v-model="mailDraft.host" maxlength="255" placeholder="smtp.qq.com" />
            </div>
            <div class="field">
              <label>端口</label>
              <input v-model.number="mailDraft.port" type="number" min="1" max="65535" />
            </div>
          </div>
          <div class="field-row">
            <div class="field">
              <label>邮箱账号</label>
              <input v-model="mailDraft.user" maxlength="255" autocomplete="off" />
            </div>
            <div class="field">
              <label>发件人</label>
              <input v-model="mailDraft.from_addr" maxlength="255" placeholder="默认与账号一致" />
            </div>
          </div>
          <div class="field">
            <label>邮箱密码 / 授权码</label>
            <input
              v-model="mailDraft.password"
              type="password"
              autocomplete="new-password"
              :placeholder="mailDraft.password_set ? '已设置，留空表示不修改' : '尚未设置'"
            />
            <span class="hint">
              当前状态：{{ mailDraft.password_set ? '已设置（不回显明文）' : '未设置' }}
            </span>
          </div>
          <label v-if="mailDraft.password_set" class="switch-row">
            <input v-model="mailDraft.clear_password" type="checkbox" />
            <span>清除已保存的密码</span>
          </label>
          <div class="form-actions">
            <button class="btn primary" type="button" :disabled="savingGroup === 'mail'" @click="saveMail">
              {{ savingGroup === 'mail' ? '保存中…' : '保存邮箱设置' }}
            </button>
          </div>
        </div>

        <div class="panel">
          <h2>
            测试发送
            <Tip text="测试发送使用已保存的配置，修改后请先保存再测试。" />
          </h2>
          <div class="field-row">
            <div class="field">
              <label>收件邮箱（留空发送到主人邮箱）</label>
              <input v-model="testTo" type="email" placeholder="owner@example.com" />
            </div>
          </div>
          <div class="form-actions">
            <button class="btn" type="button" :disabled="testingMail" @click="testMail">
              {{ testingMail ? '发送中…' : '发送测试邮件' }}
            </button>
          </div>
        </div>
      </div>

      <!-- 评论 -->
      <div v-if="activeTab === 'comment'" class="groups">
        <div class="panel">
          <h2>评论设置</h2>
          <label class="switch-row">
            <input v-model="commentDraft.enabled" type="checkbox" />
            <span>允许访客发表评论</span>
          </label>
          <label class="switch-row">
            <input v-model="commentDraft.show_region" type="checkbox" />
            <span>在公开评论中显示评论者归属地</span>
          </label>
          <div class="field">
            <label>屏蔽词（每行一个或用逗号分隔）</label>
            <textarea v-model="commentDraft.block_words" rows="6" maxlength="2000" />
          </div>
          <div class="form-actions">
            <button class="btn primary" type="button" :disabled="savingGroup === 'comment'" @click="saveComment">
              {{ savingGroup === 'comment' ? '保存中…' : '保存评论设置' }}
            </button>
          </div>
        </div>
      </div>

      <!-- 图床 -->
      <div v-if="activeTab === 'image'" class="groups">
        <div class="panel">
          <h2>图床设置</h2>
          <div class="field">
            <label>
              图床基础 URL
              <Tip text="保存时会自动去除首尾空白与末尾斜杠，用于生成图片地址及后续的图床域名校验。" />
            </label>
            <input v-model="imageDraft.base_url" maxlength="255" placeholder="https://image.wind-watcher.cn" />
          </div>
          <div class="form-actions">
            <button class="btn primary" type="button" :disabled="savingGroup === 'image'" @click="saveImage">
              {{ savingGroup === 'image' ? '保存中…' : '保存图床设置' }}
            </button>
          </div>
        </div>
      </div>

      <!-- 游戏 -->
      <div v-if="activeTab === 'game'" class="groups">
        <div class="panel">
          <h2>SteamGridDB</h2>
          <div class="field">
            <label>
              SteamGridDB API Key
              <Tip text="用于后台手动抓取候选封面与自动补齐封面；未设置时仅从 Steam 商店获取。" />
            </label>
            <input
              v-model="gameDraft.steamgriddb_api_key"
              type="password"
              autocomplete="new-password"
              :placeholder="gameDraft.steamgriddb_api_key_set ? '已设置，留空表示不修改' : '尚未设置'"
            />
            <span class="hint">
              当前状态：{{ gameDraft.steamgriddb_api_key_set ? '已设置（不回显明文）' : '未设置' }}
            </span>
          </div>
          <label v-if="gameDraft.steamgriddb_api_key_set" class="switch-row">
            <input v-model="gameDraft.clear_steamgriddb_api_key" type="checkbox" />
            <span>清除已保存的 API Key</span>
          </label>
          <div class="form-actions">
            <button class="btn primary" type="button" :disabled="savingGroup === 'game'" @click="saveGame">
              {{ savingGroup === 'game' ? '保存中…' : '保存游戏设置' }}
            </button>
          </div>
        </div>
      </div>

      <!-- 地图 -->
      <div v-if="activeTab === 'map'" class="groups">
        <div class="panel">
          <h2>
            地图服务
            <Tip text="地图服务商配置用于评论归属地等地点搜索与逆解析；前台地图轮廓默认使用本地行政区划数据，不加载外部瓦片。测试使用已保存的提供商与 Key，修改后请先保存。" />
          </h2>
          <div class="field-row">
            <div class="field">
              <label>地图提供商</label>
              <select v-model="mapDraft.provider">
                <option value="amap">高德地图</option>
                <option value="tencent">腾讯地图</option>
                <option value="baidu">百度地图</option>
              </select>
            </div>
            <div class="field">
              <label>API Key</label>
              <input
                v-model="mapDraft.key"
                type="password"
                autocomplete="new-password"
                :placeholder="mapDraft.key_set ? '已设置，留空表示不修改' : '尚未设置'"
              />
              <span class="hint">
                当前状态：{{ mapDraft.key_set ? '已设置（不回显明文）' : '未设置' }}
              </span>
            </div>
          </div>
          <label v-if="mapDraft.key_set" class="switch-row">
            <input v-model="mapDraft.clear_key" type="checkbox" />
            <span>清除已保存的 API Key</span>
          </label>
          <p v-if="mapTestResult" class="hint">{{ mapTestResult }}</p>
          <div class="form-actions">
            <button class="btn primary" type="button" :disabled="savingGroup === 'map'" @click="saveMap">
              {{ savingGroup === 'map' ? '保存中…' : '保存地图设置' }}
            </button>
            <button class="btn" type="button" :disabled="testingMap || savingGroup === 'map'" @click="testMap">
              {{ testingMap ? '测试中…' : '测试连通性' }}
            </button>
          </div>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.settings {
  position: relative;
  max-width: 100%;
  min-width: 0;
}

.toast {
  position: fixed;
  top: 18px;
  right: 20px;
  z-index: 50;
  padding: 10px 16px;
  border-radius: 10px;
  background: var(--brand-strong);
  color: #fff;
  font-size: 13px;
  box-shadow: 0 12px 32px rgba(16, 33, 28, 0.45);
}

.error-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: flex-start;
}

.tabs {
  display: flex;
  gap: 6px;
  padding: 6px;
  margin-bottom: 14px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: #ffffff;
  overflow-x: auto;
}

.tab {
  position: relative;
  flex: none;
  padding: 8px 14px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--muted);
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
}

.tab:hover {
  color: var(--text);
  background: var(--brand-softer);
}

.tab.active {
  background: rgba(63, 155, 133, 0.18);
  color: var(--brand-strong);
  font-weight: 600;
}

.dirty-dot {
  position: absolute;
  top: 5px;
  right: 5px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--warning);
}

.group-error {
  margin: 0 0 12px;
}

.groups {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.panel {
  min-width: 0;
}

.panel h2 {
  margin: 0 0 12px;
  font-size: 15px;
  font-weight: 600;
}

.avatar-row {
  display: flex;
  gap: 18px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.avatar-fields {
  flex: 1;
  min-width: 220px;
}

.field textarea {
  resize: vertical;
  min-height: 68px;
}

.field select,
.list-row select,
.list-row input {
  padding: 9px 11px;
  border-radius: 8px;
  border: 1px solid var(--border-strong);
  background: #ffffff;
  color: var(--text);
  font-size: 13px;
  font-family: inherit;
  min-width: 0;
}

.list-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.list-row input {
  flex: 1;
  min-width: 150px;
}

.list-row select {
  width: 130px;
}

.list-row .btn {
  padding: 7px 10px;
}

.switch-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-size: 13px;
  color: var(--muted-strong);
  cursor: pointer;
}

.switch-row input {
  width: 16px;
  height: 16px;
  accent-color: var(--accent);
}

.form-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}

.preview-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  margin-bottom: 16px;
  border-radius: 10px;
  border: 1px dashed var(--border-strong);
  background: var(--panel-soft);
}

.preview-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 15px;
}

.preview-logo {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  object-fit: cover;
}

.preview-mark {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  background: var(--brand);
  display: grid;
  place-items: center;
  font-weight: 700;
}

.preview-line {
  color: var(--muted);
  font-size: 12px;
  word-break: break-all;
}

.picker-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

@media (max-width: 780px) {
  .toast {
    left: 12px;
    right: 12px;
    text-align: center;
  }

  .field-row {
    grid-template-columns: 1fr;
  }

  .avatar-row {
    flex-direction: column;
  }

  .avatar-fields {
    min-width: 0;
  }
}
</style>
