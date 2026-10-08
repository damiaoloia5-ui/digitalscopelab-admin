<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { ApiClientError } from '@digitalscopelab/api-client'

import AdminLayout from '@/layouts/AdminLayout.vue'
import {
  createOpenRelease,
  createOpenSourceFile,
  deleteOpenArtifact,
  deleteOpenProject,
  deleteOpenRelease,
  deleteOpenSourceFile,
  getOpenProject,
  publishOpenProject,
  publishOpenRelease,
  triggerOpenRebuild,
  unpublishOpenProject,
  unpublishOpenRelease,
  updateOpenProject,
  updateOpenRelease,
  updateOpenSourceFile,
  uploadOpenArtifact,
  type OpenProjectDetail,
} from '@/api/open'

/**
 * Open 开源台 · 项目编辑发布页（ADR-030）：
 * 一页四区——基本信息 / 介绍（Markdown）/ 源码文件 / 版本与发行包；
 * 所有写操作返回完整详情，直接替换本地状态（无脏检查负担）。
 * zh 必填、enUS 留空 = 未提供英文（内容级 locale 独立，公开站不假翻译）。
 */

const route = useRoute()
const router = useRouter()

const projectId = computed(() => String(route.params.id ?? ''))

const detail = ref<OpenProjectDetail | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)
const message = ref<string | null>(null)
const actionError = ref<string | null>(null)

function flash(text: string): void {
  message.value = text
  actionError.value = null
  window.setTimeout(() => {
    if (message.value === text) message.value = null
  }, 3500)
}

function fail(thrown: unknown, fallback: string): void {
  actionError.value = thrown instanceof ApiClientError ? thrown.message : fallback
}

function apply(next: OpenProjectDetail): void {
  detail.value = next
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null
  try {
    detail.value = await getOpenProject(projectId.value)
  } catch (thrown) {
    loadError.value = thrown instanceof ApiClientError ? thrown.message : '项目加载失败'
  } finally {
    loading.value = false
  }
}

/* ---------------- 基本信息 ---------------- */

const PLATFORM_OPTIONS = [
  { value: 'windows', label: 'Windows' },
  { value: 'macos', label: 'macOS' },
  { value: 'linux', label: 'Linux' },
  { value: 'web', label: 'Web' },
  { value: 'cli', label: 'CLI' },
  { value: 'script', label: '脚本' },
  { value: 'source', label: '源码包' },
] as const

const baseForm = ref({
  slug: '',
  name: '',
  license: 'MIT',
  repoUrl: '',
  tags: '',
  featured: false,
  order: 0,
})

const baseDirty = ref(false)

function fillBaseForm(): void {
  if (detail.value === null) return
  baseForm.value = {
    slug: detail.value.slug,
    name: detail.value.name,
    license: detail.value.license,
    repoUrl: detail.value.repoUrl ?? '',
    tags: detail.value.tags.join(', '),
    featured: detail.value.featured,
    order: detail.value.order,
  }
  baseDirty.value = false
}

function onBaseInput(): void {
  baseDirty.value = true
}

async function saveBase(): Promise<void> {
  if (detail.value === null) return
  try {
    apply(
      await updateOpenProject(detail.value.id, {
        slug: baseForm.value.slug,
        name: baseForm.value.name,
        license: baseForm.value.license,
        repoUrl: baseForm.value.repoUrl.trim().length > 0 ? baseForm.value.repoUrl.trim() : null,
        tags: baseForm.value.tags
          .split(/[,，]/)
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
          .slice(0, 12),
        featured: baseForm.value.featured,
        order: baseForm.value.order,
      }),
    )
    baseDirty.value = false
    flash('基本信息已保存')
  } catch (thrown) {
    fail(thrown, '基本信息保存失败')
  }
}

/* ---------------- 介绍 ---------------- */

const descForm = ref({ zhCN: '', enUS: '' })
const descDirty = ref(false)

function fillDescForm(): void {
  if (detail.value === null) return
  descForm.value = {
    zhCN: detail.value.description.zhCN,
    enUS: detail.value.description.enUS,
  }
  descDirty.value = false
}

async function saveDescription(): Promise<void> {
  if (detail.value === null) return
  try {
    apply(
      await updateOpenProject(detail.value.id, {
        tagline: { zhCN: taglineZh.value.trim(), enUS: taglineEn.value.trim() },
        description: { zhCN: descForm.value.zhCN, enUS: descForm.value.enUS },
      }),
    )
    descDirty.value = false
    taglineDirty.value = false
    flash('介绍已保存')
  } catch (thrown) {
    fail(thrown, '介绍保存失败')
  }
}

const taglineZh = ref('')
const taglineEn = ref('')
const taglineDirty = ref(false)

/* ---------------- 源码文件 ---------------- */

const LANGUAGES = [
  'text',
  'typescript',
  'javascript',
  'python',
  'java',
  'go',
  'rust',
  'c',
  'cpp',
  'csharp',
  'shell',
  'powershell',
  'sql',
  'json',
  'yaml',
  'markdown',
  'html',
  'css',
] as const

const sourceForm = ref({ path: '', language: 'text', content: '' })
const sourceEditingId = ref<string | null>(null)
const sourceSaving = ref(false)

function resetSourceForm(): void {
  sourceForm.value = { path: '', language: 'text', content: '' }
  sourceEditingId.value = null
}

function editSource(file: { id: string; path: string; language: string; content: string }): void {
  sourceEditingId.value = file.id
  sourceForm.value = { path: file.path, language: file.language, content: file.content }
}

async function saveSource(): Promise<void> {
  if (detail.value === null) return
  sourceSaving.value = true
  try {
    const input = {
      path: sourceForm.value.path.trim(),
      language: sourceForm.value.language,
      content: sourceForm.value.content,
      order: 0,
    }
    apply(
      sourceEditingId.value !== null
        ? await updateOpenSourceFile(sourceEditingId.value, input)
        : await createOpenSourceFile(detail.value.id, input),
    )
    resetSourceForm()
    flash('源码文件已保存')
  } catch (thrown) {
    fail(thrown, '源码文件保存失败')
  } finally {
    sourceSaving.value = false
  }
}

async function removeSource(fileId: string): Promise<void> {
  if (!window.confirm('删除该源码文件？')) return
  try {
    apply(await deleteOpenSourceFile(fileId))
    flash('源码文件已删除')
  } catch (thrown) {
    fail(thrown, '删除失败')
  }
}

/* ---------------- 版本与发行包 ---------------- */

const releaseForm = ref({ version: '', channel: 'STABLE', changelogZh: '', changelogEn: '' })
const releaseCreating = ref(false)
const changelogDrafts = ref<Record<string, { zhCN: string; enUS: string }>>({})

async function createRelease(): Promise<void> {
  if (detail.value === null) return
  releaseCreating.value = true
  try {
    apply(
      await createOpenRelease(detail.value.id, {
        version: releaseForm.value.version.trim(),
        channel: releaseForm.value.channel === 'BETA' ? 'BETA' : 'STABLE',
        changelog:
          releaseForm.value.changelogZh.trim().length > 0
            ? { zhCN: releaseForm.value.changelogZh, enUS: releaseForm.value.changelogEn }
            : null,
      }),
    )
    releaseForm.value = { version: '', channel: 'STABLE', changelogZh: '', changelogEn: '' }
    flash('版本已创建（草稿）——上传发行包后即可上架')
  } catch (thrown) {
    fail(thrown, '版本创建失败')
  } finally {
    releaseCreating.value = false
  }
}

function startEditChangelog(release: {
  id: string
  changelog: { zhCN: string; enUS: string } | null
}): void {
  changelogDrafts.value[release.id] = {
    zhCN: release.changelog?.zhCN ?? '',
    enUS: release.changelog?.enUS ?? '',
  }
}

/**
 * 模板 v-model 取值（noUncheckedIndexedAccess 下不写 `!`）：
 * 返回该版本的草稿对象；不存在时初始化（v-if 已保证渲染时存在，此为类型收口）。
 */
function changelogDraft(releaseId: string): { zhCN: string; enUS: string } {
  const existing = changelogDrafts.value[releaseId]
  if (existing !== undefined) return existing
  const fresh = { zhCN: '', enUS: '' }
  changelogDrafts.value[releaseId] = fresh
  return fresh
}

async function saveChangelog(releaseId: string): Promise<void> {
  const draft = changelogDrafts.value[releaseId]
  if (draft === undefined) return
  try {
    apply(
      await updateOpenRelease(releaseId, {
        changelog: draft.zhCN.trim().length > 0 ? { zhCN: draft.zhCN, enUS: draft.enUS } : null,
      }),
    )
    delete changelogDrafts.value[releaseId]
    flash('更新说明已保存')
  } catch (thrown) {
    fail(thrown, '更新说明保存失败')
  }
}

async function toggleRelease(releaseId: string, publish: boolean): Promise<void> {
  try {
    apply(publish ? await publishOpenRelease(releaseId) : await unpublishOpenRelease(releaseId))
    flash(publish ? '版本已上架' : '版本已下架')
  } catch (thrown) {
    fail(thrown, publish ? '版本上架失败（需至少 1 个发行包）' : '版本下架失败')
  }
}

async function removeRelease(releaseId: string): Promise<void> {
  if (!window.confirm('删除该版本（连同发行包文件）？')) return
  try {
    apply(await deleteOpenRelease(releaseId))
    flash('版本已删除')
  } catch (thrown) {
    fail(thrown, '版本删除失败')
  }
}

/* 上传（XHR 进度） */

const uploadState = ref<Record<string, { fraction: number; filename: string } | { error: string }>>(
  {},
)
const uploadPlatform = ref<Record<string, string>>({})

async function onArtifactSelected(releaseId: string, event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file === undefined) return
  uploadState.value[releaseId] = { fraction: 0, filename: file.name }
  try {
    const next = await uploadOpenArtifact(releaseId, file, {
      platform: uploadPlatform.value[releaseId] ?? null,
      onProgress: (fraction) => {
        uploadState.value[releaseId] = { fraction, filename: file.name }
      },
    })
    apply(next)
    flash(`已上传 ${file.name}（sha256 已登记）`)
  } catch (thrown) {
    uploadState.value[releaseId] = {
      error: thrown instanceof ApiClientError ? thrown.message : '上传失败',
    }
  }
}

async function removeArtifact(artifactId: string): Promise<void> {
  if (!window.confirm('删除该发行包（含磁盘文件）？')) return
  try {
    apply(await deleteOpenArtifact(artifactId))
    flash('发行包已删除')
  } catch (thrown) {
    fail(thrown, '发行包删除失败')
  }
}

/** 上传态单行文案（模板不做类型断言，展示逻辑收拢在 script） */
function uploadText(releaseId: string): string {
  const state = uploadState.value[releaseId]
  if (state === undefined) return ''
  if ('fraction' in state) return `${state.filename} ${Math.round(state.fraction * 100)}%`
  return state.error
}

function cancelChangelog(releaseId: string): void {
  delete changelogDrafts.value[releaseId]
}

/* ---------------- 项目发布 ---------------- */

async function toggleProject(publish: boolean): Promise<void> {
  if (detail.value === null) return
  try {
    apply(
      publish
        ? await publishOpenProject(detail.value.id)
        : await unpublishOpenProject(detail.value.id),
    )
    flash(publish ? '内容已上架；网站是否生效请查看部署记录' : '内容已下架；静态网站需完成新部署')
  } catch (thrown) {
    fail(thrown, publish ? '上架失败（需已有可下载版本）' : '下架失败')
  }
}

async function rebuild(): Promise<void> {
  try {
    const result = await triggerOpenRebuild()
    flash(`部署任务 #${result.deploymentId}：${result.status}；待执行端处理，不代表网站已更新`)
  } catch (thrown) {
    fail(thrown, '重建触发失败')
  }
}

async function removeProject(): Promise<void> {
  if (detail.value === null) return
  if (!window.confirm('删除整个项目（含全部版本/发行包/源码文件）？不可恢复。')) return
  try {
    await deleteOpenProject(detail.value.id)
    void router.push('/open/projects')
  } catch (thrown) {
    fail(thrown, '项目删除失败')
  }
}

/* ---------------- 展示辅助 ---------------- */

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${bytes} B`
}

function shortSha(sha: string): string {
  return sha.slice(0, 12)
}

const publishReadiness = computed(() => {
  if (detail.value === null) return { ok: false, hint: '' }
  const published = detail.value.releases.filter(
    (release) => release.status === 'PUBLISHED' && release.artifacts.length > 0,
  )
  if (published.length === 0) {
    return { ok: false, hint: '上架需要：至少一个已上架版本且该版本至少有 1 个发行包' }
  }
  return { ok: true, hint: `可上架（${published.length} 个可下载版本）` }
})

onMounted(async () => {
  await load()
  fillBaseForm()
  fillDescForm()
  if (detail.value !== null) {
    taglineZh.value = detail.value.tagline.zhCN
    taglineEn.value = detail.value.tagline.enUS
  }
})
</script>

<template>
  <AdminLayout>
    <template #heading>Open · {{ detail?.name ?? '项目编辑' }}</template>

    <div class="oe">
      <p v-if="loadError !== null" class="oe__error" role="alert">{{ loadError }}</p>
      <div v-if="loading" class="oe__empty">加载中…</div>

      <template v-else-if="detail !== null">
        <div v-if="message !== null" class="oe__flash">{{ message }}</div>
        <div v-if="actionError !== null" class="oe__error" role="alert">{{ actionError }}</div>

        <!-- 发布条 -->
        <section class="oe__section oe__publish">
          <div class="oe__publish-state">
            <span
              class="oe__badge"
              :class="detail.status === 'PUBLISHED' ? 'oe__badge--published' : ''"
            >
              {{ detail.status === 'PUBLISHED' ? '已上架' : '草稿' }}
            </span>
            <span class="oe__muted">
              {{ publishReadiness.ok ? publishReadiness.hint : publishReadiness.hint }}
              · 累计下载 {{ detail.totalDownloads }}
            </span>
          </div>
          <div class="oe__publish-actions">
            <button
              v-if="detail.status !== 'PUBLISHED'"
              class="oe__primary"
              type="button"
              :disabled="!publishReadiness.ok"
              @click="toggleProject(true)"
            >
              上架项目
            </button>
            <button v-else class="oe__ghost" type="button" @click="toggleProject(false)">
              下架
            </button>
            <button class="oe__ghost" type="button" @click="rebuild">重建前台站点</button>
            <button class="oe__danger" type="button" @click="removeProject">删除项目</button>
          </div>
        </section>

        <!-- 基本信息 -->
        <section class="oe__section">
          <p class="oe__label">基本信息</p>
          <div class="oe__form-grid">
            <label class="oe__field">
              <span>项目名 *</span>
              <input v-model="baseForm.name" type="text" @input="onBaseInput" />
            </label>
            <label class="oe__field">
              <span>slug（URL 标识）*</span>
              <input v-model="baseForm.slug" type="text" @input="onBaseInput" />
            </label>
            <label class="oe__field">
              <span>License</span>
              <input v-model="baseForm.license" type="text" @input="onBaseInput" />
            </label>
            <label class="oe__field">
              <span>外部仓库（https://，可留空）</span>
              <input
                v-model="baseForm.repoUrl"
                type="text"
                placeholder="https://github.com/..."
                @input="onBaseInput"
              />
            </label>
            <label class="oe__field oe__field--wide">
              <span>标签（逗号分隔，≤12）</span>
              <input
                v-model="baseForm.tags"
                type="text"
                placeholder="cli, windows, productivity"
                @input="onBaseInput"
              />
            </label>
            <label class="oe__field">
              <span>排序（小在前）</span>
              <input
                v-model.number="baseForm.order"
                type="number"
                min="0"
                max="999"
                @input="onBaseInput"
              />
            </label>
            <label class="oe__field oe__field--check">
              <input v-model="baseForm.featured" type="checkbox" @change="onBaseInput" />
              <span>首页精选</span>
            </label>
          </div>
          <div class="oe__field-actions">
            <button class="oe__primary" type="button" :disabled="!baseDirty" @click="saveBase">
              保存基本信息
            </button>
          </div>
        </section>

        <!-- 介绍 -->
        <section class="oe__section">
          <p class="oe__label">介绍（Markdown；中文必填，英文可留空）</p>
          <label class="oe__field">
            <span>一句话标语 · 中文 *</span>
            <input v-model="taglineZh" type="text" @input="taglineDirty = true" />
          </label>
          <label class="oe__field">
            <span>一句话标语 · English</span>
            <input v-model="taglineEn" type="text" @input="taglineDirty = true" />
          </label>
          <label class="oe__field">
            <span>详细介绍 · 中文（Markdown）*</span>
            <textarea
              v-model="descForm.zhCN"
              class="oe__mono"
              rows="10"
              @input="descDirty = true"
            />
          </label>
          <label class="oe__field">
            <span>详细介绍 · English（Markdown，可留空 = 不提供英文）</span>
            <textarea v-model="descForm.enUS" class="oe__mono" rows="8" @input="descDirty = true" />
          </label>
          <div class="oe__field-actions">
            <button
              class="oe__primary"
              type="button"
              :disabled="!descDirty && !taglineDirty"
              @click="saveDescription"
            >
              保存介绍
            </button>
          </div>
        </section>

        <!-- 源码文件 -->
        <section class="oe__section">
          <p class="oe__label">源码文件（前台语法高亮展示）</p>
          <table v-if="detail.sourceFiles.length > 0" class="oe__table">
            <thead>
              <tr>
                <th>路径</th>
                <th>语言</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="file in detail.sourceFiles" :key="file.id">
                <td class="oe__mono">{{ file.path }}</td>
                <td class="oe__muted">{{ file.language }}</td>
                <td class="oe__row-actions">
                  <button class="oe__link-btn" type="button" @click="editSource(file)">编辑</button>
                  <button
                    class="oe__link-btn oe__link-btn--danger"
                    type="button"
                    @click="removeSource(file.id)"
                  >
                    删除
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
          <p v-else class="oe__empty">暂无源码文件——把核心文件贴进来，前台会自动排版高亮。</p>

          <div class="oe__subform">
            <p class="oe__label">
              {{ sourceEditingId !== null ? '编辑源码文件' : '新增源码文件' }}
            </p>
            <div class="oe__form-grid">
              <label class="oe__field">
                <span>路径（如 src/main.py）*</span>
                <input v-model="sourceForm.path" type="text" />
              </label>
              <label class="oe__field">
                <span>语言</span>
                <select v-model="sourceForm.language">
                  <option v-for="lang in LANGUAGES" :key="lang" :value="lang">{{ lang }}</option>
                </select>
              </label>
            </div>
            <label class="oe__field">
              <span>内容 *</span>
              <textarea v-model="sourceForm.content" class="oe__mono" rows="12" />
            </label>
            <div class="oe__field-actions">
              <button
                class="oe__primary"
                type="button"
                :disabled="
                  sourceSaving || sourceForm.path.length === 0 || sourceForm.content.length === 0
                "
                @click="saveSource"
              >
                {{ sourceSaving ? '保存中…' : sourceEditingId !== null ? '保存修改' : '添加文件' }}
              </button>
              <button
                v-if="sourceEditingId !== null"
                class="oe__ghost"
                type="button"
                @click="resetSourceForm"
              >
                取消编辑
              </button>
            </div>
          </div>
        </section>

        <!-- 版本与发行包 -->
        <section class="oe__section">
          <p class="oe__label">版本与发行包</p>

          <div class="oe__subform">
            <p class="oe__label">新建版本</p>
            <div class="oe__form-grid">
              <label class="oe__field">
                <span>版本号（如 1.0.0 / 0.3.0-beta.1）*</span>
                <input v-model="releaseForm.version" type="text" />
              </label>
              <label class="oe__field">
                <span>通道</span>
                <select v-model="releaseForm.channel">
                  <option value="STABLE">STABLE（稳定）</option>
                  <option value="BETA">BETA（测试）</option>
                </select>
              </label>
            </div>
            <label class="oe__field">
              <span>更新说明 · 中文（Markdown，可留空）</span>
              <textarea v-model="releaseForm.changelogZh" class="oe__mono" rows="3" />
            </label>
            <label class="oe__field">
              <span>更新说明 · English</span>
              <textarea v-model="releaseForm.changelogEn" class="oe__mono" rows="2" />
            </label>
            <div class="oe__field-actions">
              <button
                class="oe__primary"
                type="button"
                :disabled="releaseCreating || releaseForm.version.length === 0"
                @click="createRelease"
              >
                {{ releaseCreating ? '创建中…' : '创建版本（草稿）' }}
              </button>
            </div>
          </div>

          <div v-if="detail.releases.length === 0" class="oe__empty">
            还没有版本——创建第一个版本并上传安装包。
          </div>
          <article v-for="release in detail.releases" :key="release.id" class="oe__release">
            <header class="oe__release-head">
              <div>
                <strong class="oe__mono">v{{ release.version }}</strong>
                <span class="oe__badge oe__badge--channel">{{ release.channel }}</span>
                <span
                  class="oe__badge"
                  :class="release.status === 'PUBLISHED' ? 'oe__badge--published' : ''"
                >
                  {{ release.status === 'PUBLISHED' ? '已上架' : '草稿' }}
                </span>
                <span v-if="release.publishedAt !== null" class="oe__muted">
                  {{ release.publishedAt.slice(0, 10) }}
                </span>
              </div>
              <div class="oe__row-actions">
                <button
                  v-if="release.status !== 'PUBLISHED'"
                  class="oe__link-btn"
                  type="button"
                  :disabled="release.artifacts.length === 0"
                  @click="toggleRelease(release.id, true)"
                >
                  上架版本
                </button>
                <button
                  v-else
                  class="oe__link-btn"
                  type="button"
                  @click="toggleRelease(release.id, false)"
                >
                  下架版本
                </button>
                <button class="oe__link-btn" type="button" @click="startEditChangelog(release)">
                  更新说明
                </button>
                <button
                  class="oe__link-btn oe__link-btn--danger"
                  type="button"
                  @click="removeRelease(release.id)"
                >
                  删除版本
                </button>
              </div>
            </header>

            <div v-if="changelogDrafts[release.id] !== undefined" class="oe__changelog-edit">
              <label class="oe__field">
                <span>更新说明 · 中文</span>
                <textarea v-model="changelogDraft(release.id).zhCN" class="oe__mono" rows="3" />
              </label>
              <label class="oe__field">
                <span>更新说明 · English</span>
                <textarea v-model="changelogDraft(release.id).enUS" class="oe__mono" rows="2" />
              </label>
              <div class="oe__field-actions">
                <button class="oe__primary" type="button" @click="saveChangelog(release.id)">
                  保存
                </button>
                <button class="oe__ghost" type="button" @click="cancelChangelog(release.id)">
                  取消
                </button>
              </div>
            </div>
            <p v-else-if="release.changelog !== null" class="oe__changelog oe__mono">
              {{ release.changelog.zhCN }}
            </p>

            <div class="oe__upload">
              <select v-model="uploadPlatform[release.id]" class="oe__upload-platform">
                <option value="">平台（自动）</option>
                <option
                  v-for="platform in PLATFORM_OPTIONS"
                  :key="platform.value"
                  :value="platform.value"
                >
                  {{ platform.label }}
                </option>
              </select>
              <label class="oe__upload-btn">
                上传发行包
                <input type="file" @change="onArtifactSelected(release.id, $event)" />
              </label>
              <span v-if="uploadState[release.id] !== undefined" class="oe__upload-state">
                {{ uploadText(release.id) }}
              </span>
            </div>

            <table v-if="release.artifacts.length > 0" class="oe__table">
              <thead>
                <tr>
                  <th>文件</th>
                  <th>平台</th>
                  <th>大小</th>
                  <th>sha256（前 12 位）</th>
                  <th>下载</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="artifact in release.artifacts" :key="artifact.id">
                  <td class="oe__mono">{{ artifact.filename }}</td>
                  <td class="oe__muted">{{ artifact.platform ?? '—' }}</td>
                  <td class="oe__num">{{ formatBytes(artifact.size) }}</td>
                  <td class="oe__mono oe__muted">{{ shortSha(artifact.sha256) }}</td>
                  <td class="oe__num">{{ artifact.downloadCount }}</td>
                  <td>
                    <button
                      class="oe__link-btn oe__link-btn--danger"
                      type="button"
                      @click="removeArtifact(artifact.id)"
                    >
                      删除
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </article>
        </section>
      </template>
      <p v-else class="oe__empty">项目不存在</p>
    </div>
  </AdminLayout>
</template>

<style scoped>
.oe {
  display: grid;
  gap: 18px;
  font-size: 14px;
}

.oe__section {
  border: 1px solid var(--ds-color-line);
  border-radius: 10px;
  background: var(--ds-color-surface);
  padding: 16px;
  display: grid;
  gap: 14px;
}

.oe__publish {
  flex-direction: column;
}

.oe__publish-state {
  display: flex;
  align-items: center;
  gap: 10px;
}

.oe__publish-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.oe__label {
  margin: 0;
  font-size: 11px;
  font-weight: 550;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--ds-color-text-muted);
}

.oe__form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 12px;
}

.oe__field {
  display: grid;
  gap: 6px;
  font-size: 12.5px;
  color: var(--ds-color-text-secondary);
}

.oe__field--wide {
  grid-column: 1 / -1;
}

.oe__field--check {
  display: flex;
  align-items: center;
  gap: 8px;
}

.oe__field input,
.oe__field select,
.oe__field textarea {
  padding: 8px 10px;
  border: 1px solid var(--ds-color-line);
  border-radius: 8px;
  background: var(--ds-color-canvas, #fff);
  font-size: 13.5px;
  color: inherit;
}

.oe__mono {
  font-family: var(--ds-font-mono, 'JetBrains Mono', Consolas, monospace);
  font-size: 12.5px;
}

.oe__field-actions {
  display: flex;
  gap: 10px;
}

.oe__primary {
  padding: 8px 16px;
  border: none;
  border-radius: 8px;
  background: var(--ds-color-primary, #2456e6);
  color: #fff;
  font-size: 13.5px;
  cursor: pointer;
}

.oe__primary:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.oe__ghost {
  padding: 8px 16px;
  border: 1px solid var(--ds-color-line);
  border-radius: 8px;
  background: transparent;
  color: var(--ds-color-text-secondary);
  font-size: 13.5px;
  cursor: pointer;
}

.oe__danger {
  padding: 8px 16px;
  border: 1px solid color-mix(in srgb, var(--adm-status-danger) 45%, transparent);
  border-radius: 8px;
  background: transparent;
  color: var(--adm-status-danger);
  font-size: 13.5px;
  cursor: pointer;
}

.oe__table {
  width: 100%;
  border-collapse: collapse;
  border: 1px solid var(--ds-color-line);
  font-size: 13px;
}

.oe__table th {
  text-align: left;
  padding: 8px 10px;
  font-size: 11.5px;
  font-weight: 550;
  color: var(--ds-color-text-muted);
  border-bottom: 1px solid var(--ds-color-line);
}

.oe__table td {
  padding: 8px 10px;
  border-bottom: 1px solid var(--ds-color-line);
}

.oe__table tr:last-child td {
  border-bottom: none;
}

.oe__subform {
  border: 1px dashed var(--ds-color-line);
  border-radius: 10px;
  padding: 14px;
  display: grid;
  gap: 12px;
}

.oe__release {
  border: 1px solid var(--ds-color-line);
  border-radius: 10px;
  padding: 14px;
  display: grid;
  gap: 12px;
}

.oe__release-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.oe__row-actions {
  display: flex;
  gap: 10px;
}

.oe__link-btn {
  border: none;
  background: none;
  padding: 0;
  color: var(--ds-color-primary, #2456e6);
  font-size: 13px;
  cursor: pointer;
}

.oe__link-btn--danger {
  color: var(--adm-status-danger);
}

.oe__link-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.oe__changelog {
  margin: 0;
  white-space: pre-wrap;
  color: var(--ds-color-text-secondary);
  font-size: 12.5px;
}

.oe__changelog-edit {
  display: grid;
  gap: 10px;
}

.oe__upload {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.oe__upload-platform {
  padding: 7px 10px;
  border: 1px solid var(--ds-color-line);
  border-radius: 8px;
  background: var(--ds-color-canvas, #fff);
  font-size: 13px;
}

.oe__upload-btn {
  display: inline-block;
  padding: 8px 16px;
  border: none;
  border-radius: 8px;
  background: var(--ds-color-primary, #2456e6);
  color: #fff;
  font-size: 13.5px;
  cursor: pointer;
}

.oe__upload-btn input {
  display: none;
}

.oe__upload-state {
  font-size: 12.5px;
  color: var(--ds-color-text-secondary);
}

.oe__badge {
  display: inline-block;
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  border: 1px solid var(--ds-color-line);
  color: var(--ds-color-text-secondary);
  margin-left: 6px;
}

.oe__badge--published {
  border-color: color-mix(in srgb, var(--adm-status-ok) 45%, transparent);
  background: var(--adm-status-ok-bg);
  color: var(--adm-status-ok);
  font-weight: 600;
}

.oe__badge--channel {
  text-transform: lowercase;
}

.oe__num {
  font-variant-numeric: tabular-nums;
}

.oe__muted {
  color: var(--ds-color-text-muted);
}

.oe__empty {
  margin: 0;
  font-size: 13px;
  color: var(--ds-color-text-muted);
}

.oe__flash {
  padding: 10px 12px;
  border: 1px solid color-mix(in srgb, var(--adm-status-ok) 45%, transparent);
  border-radius: 8px;
  background: var(--adm-status-ok-bg);
  color: var(--adm-status-ok);
  font-size: 13px;
}

.oe__error {
  margin: 0;
  padding: 10px 12px;
  border: 1px solid color-mix(in srgb, var(--adm-status-danger) 45%, transparent);
  border-radius: 8px;
  background: var(--adm-status-danger-bg);
  color: var(--adm-status-danger);
  font-size: 13px;
}
</style>
