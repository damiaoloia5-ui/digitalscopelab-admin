<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import { ApiClientError } from '@digitalscopelab/api-client'

import AdminLayout from '@/layouts/AdminLayout.vue'
import {
  createOpenProject,
  getOpenOverview,
  listOpenProjects,
  type OpenAdminOverviewData,
  type OpenProjectDetail,
} from '@/api/open'

/**
 * Open 开源台 · 项目列表（ADR-030）：
 * 顶部聚合统计 + 项目表（状态/版本/下载量）+ 新建项目（最小表单：名称/slug/双语标语，
 * 建为 DRAFT 后进入编辑页补介绍、源码与发行包）。
 */

const router = useRouter()

const projects = ref<OpenProjectDetail[]>([])
const overview = ref<OpenAdminOverviewData | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)

const showCreate = ref(false)
const creating = ref(false)
const createError = ref<string | null>(null)
const createForm = ref({
  slug: '',
  name: '',
  taglineZh: '',
  taglineEn: '',
})

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null
  try {
    const [list, stats] = await Promise.all([listOpenProjects(), getOpenOverview()])
    projects.value = list.items
    overview.value = stats
  } catch (thrown) {
    loadError.value = thrown instanceof ApiClientError ? thrown.message : '项目列表加载失败'
  } finally {
    loading.value = false
  }
}

const slugDirty = ref(false)
function syncSlug(): void {
  if (slugDirty.value) return
  createForm.value.slug = createForm.value.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

async function submitCreate(): Promise<void> {
  creating.value = true
  createError.value = null
  try {
    const created = await createOpenProject({
      slug: createForm.value.slug,
      name: createForm.value.name.trim(),
      tagline: { zhCN: createForm.value.taglineZh.trim(), enUS: createForm.value.taglineEn.trim() },
      description: { zhCN: '## 项目介绍\n（待补充）', enUS: '' },
      tags: [],
      platforms: [],
      license: 'MIT',
      repoUrl: null,
      featured: false,
      order: 0,
    })
    showCreate.value = false
    createForm.value = { slug: '', name: '', taglineZh: '', taglineEn: '' }
    slugDirty.value = false
    void router.push(`/open/projects/${created.id}`)
  } catch (thrown) {
    createError.value = thrown instanceof ApiClientError ? thrown.message : '创建失败'
  } finally {
    creating.value = false
  }
}

function statusLabel(status: string): string {
  if (status === 'PUBLISHED') return '已上架'
  if (status === 'ARCHIVED') return '已归档'
  return '草稿'
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${bytes} B`
}

function formatDate(value: string): string {
  return value.slice(0, 10)
}

const emptyHint = computed(
  () => '还没有开源项目——点击「新建项目」，三分钟发布第一个：介绍 + 源码 + 安装包。',
)

onMounted(() => void load())
</script>

<template>
  <AdminLayout>
    <template #heading>Open 开源台 · 项目</template>

    <div class="op">
      <p v-if="loadError !== null" class="op__error" role="alert">{{ loadError }}</p>
      <div v-if="loading" class="op__empty">加载中…</div>

      <template v-else>
        <div v-if="overview !== null" class="op__cards">
          <div class="op__card">
            <p class="op__card-label">项目</p>
            <p class="op__card-value">{{ overview.projects.total }}</p>
            <p class="op__card-sub">
              已上架 {{ overview.projects.published }} · 草稿 {{ overview.projects.draft }}
            </p>
          </div>
          <div class="op__card">
            <p class="op__card-label">版本</p>
            <p class="op__card-value">{{ overview.releases.total }}</p>
            <p class="op__card-sub">已上架 {{ overview.releases.published }}</p>
          </div>
          <div class="op__card">
            <p class="op__card-label">发行包</p>
            <p class="op__card-value">{{ overview.artifacts.total }}</p>
            <p class="op__card-sub">共 {{ formatBytes(overview.artifacts.totalBytes) }}</p>
          </div>
          <div class="op__card">
            <p class="op__card-label">累计下载</p>
            <p class="op__card-value">{{ overview.artifacts.totalDownloads }}</p>
            <p class="op__card-sub">全部项目合计</p>
          </div>
        </div>

        <div class="op__toolbar">
          <button class="op__primary" type="button" @click="showCreate = true">新建项目</button>
        </div>

        <div v-if="showCreate" class="op__create">
          <p class="op__section-label">新建项目（创建后进入编辑页补充完整内容）</p>
          <div class="op__form-grid">
            <label class="op__field">
              <span>项目名 *</span>
              <input
                v-model="createForm.name"
                type="text"
                placeholder="如 demo-tool"
                @input="syncSlug"
              />
            </label>
            <label class="op__field">
              <span>slug（URL 标识，小写字母/数字/连字符）*</span>
              <input
                v-model="createForm.slug"
                type="text"
                placeholder="demo-tool"
                @input="slugDirty = createForm.slug.length > 0"
              />
            </label>
            <label class="op__field">
              <span>一句话标语（中文）*</span>
              <input v-model="createForm.taglineZh" type="text" placeholder="干什么用，一句话" />
            </label>
            <label class="op__field">
              <span>一句话标语（英文，可留空）</span>
              <input v-model="createForm.taglineEn" type="text" placeholder="one-liner" />
            </label>
          </div>
          <p v-if="createError !== null" class="op__error">{{ createError }}</p>
          <div class="op__form-actions">
            <button
              class="op__primary"
              type="button"
              :disabled="
                creating ||
                createForm.name.length === 0 ||
                createForm.slug.length === 0 ||
                createForm.taglineZh.trim().length === 0
              "
              @click="submitCreate"
            >
              {{ creating ? '创建中…' : '创建并编辑' }}
            </button>
            <button class="op__ghost" type="button" @click="showCreate = false">取消</button>
          </div>
        </div>

        <table v-if="projects.length > 0" class="op__table">
          <thead>
            <tr>
              <th>项目</th>
              <th>状态</th>
              <th>最新版本</th>
              <th>发行包</th>
              <th>下载</th>
              <th>更新于</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="project in projects" :key="project.id">
              <td>
                <RouterLink class="op__link" :to="`/open/projects/${project.id}`">
                  {{ project.name }}
                </RouterLink>
                <span class="op__muted"> / {{ project.slug }}</span>
              </td>
              <td>
                <span class="op__badge" :class="`op__badge--${project.status.toLowerCase()}`">
                  {{ statusLabel(project.status) }}
                </span>
              </td>
              <td class="op__num">{{ project.latestVersion ?? '—' }}</td>
              <td class="op__num">{{ project.artifactCount }}</td>
              <td class="op__num">{{ project.totalDownloads }}</td>
              <td class="op__muted">{{ formatDate(project.updatedAt) }}</td>
              <td>
                <RouterLink class="op__link" :to="`/open/projects/${project.id}`">编辑</RouterLink>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-else class="op__empty">{{ emptyHint }}</p>
      </template>
    </div>
  </AdminLayout>
</template>

<style scoped>
.op {
  display: grid;
  gap: 18px;
  font-size: 14px;
}

.op__cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 12px;
}

.op__card {
  border: 1px solid var(--ds-color-line);
  border-radius: 10px;
  background: var(--ds-color-surface);
  padding: 14px 16px;
}

.op__card-label {
  margin: 0 0 6px;
  font-size: 12px;
  color: var(--ds-color-text-muted);
}

.op__card-value {
  margin: 0;
  font-size: 26px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}

.op__card-sub {
  margin: 4px 0 0;
  font-size: 11.5px;
  color: var(--ds-color-text-muted);
}

.op__toolbar {
  display: flex;
  justify-content: flex-end;
}

.op__primary {
  padding: 8px 16px;
  border: none;
  border-radius: 8px;
  background: var(--ds-color-primary, #2456e6);
  color: #fff;
  font-size: 13.5px;
  cursor: pointer;
}

.op__primary:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.op__ghost {
  padding: 8px 16px;
  border: 1px solid var(--ds-color-line);
  border-radius: 8px;
  background: transparent;
  color: var(--ds-color-text-secondary);
  font-size: 13.5px;
  cursor: pointer;
}

.op__create {
  border: 1px solid var(--ds-color-line);
  border-radius: 10px;
  background: var(--ds-color-surface);
  padding: 16px;
  display: grid;
  gap: 14px;
}

.op__section-label {
  margin: 0;
  font-size: 11px;
  font-weight: 550;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--ds-color-text-muted);
}

.op__form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 12px;
}

.op__field {
  display: grid;
  gap: 6px;
  font-size: 12.5px;
  color: var(--ds-color-text-secondary);
}

.op__field input,
.op__field select,
.op__field textarea {
  padding: 8px 10px;
  border: 1px solid var(--ds-color-line);
  border-radius: 8px;
  background: var(--ds-color-canvas, #fff);
  font-size: 13.5px;
  color: inherit;
}

.op__form-actions {
  display: flex;
  gap: 10px;
}

.op__table {
  width: 100%;
  border-collapse: collapse;
  border: 1px solid var(--ds-color-line);
  border-radius: 10px;
  overflow: hidden;
  background: var(--ds-color-surface);
  font-size: 13.5px;
}

.op__table th {
  text-align: left;
  padding: 10px 14px;
  font-size: 11.5px;
  font-weight: 550;
  letter-spacing: 0.06em;
  color: var(--ds-color-text-muted);
  border-bottom: 1px solid var(--ds-color-line);
}

.op__table td {
  padding: 10px 14px;
  border-bottom: 1px solid var(--ds-color-line);
}

.op__table tr:last-child td {
  border-bottom: none;
}

.op__link {
  color: var(--ds-color-primary, #2456e6);
  text-decoration: none;
}

.op__num {
  font-variant-numeric: tabular-nums;
}

.op__muted {
  color: var(--ds-color-text-muted);
}

.op__badge {
  display: inline-block;
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  border: 1px solid var(--ds-color-line);
  color: var(--ds-color-text-secondary);
}

.op__badge--published {
  border-color: #7fc79f;
  background: #eef9f2;
  color: #1f7a4d;
}

.op__badge--archived {
  border-color: #d8d8d8;
  background: #f4f4f4;
  color: #888;
}

.op__empty {
  margin: 0;
  font-size: 13px;
  color: var(--ds-color-text-muted);
}

.op__error {
  margin: 0;
  padding: 10px 12px;
  border: 1px solid #f0b1b1;
  border-radius: 8px;
  background: #fef3f2;
  color: #b42318;
  font-size: 13px;
}
</style>
