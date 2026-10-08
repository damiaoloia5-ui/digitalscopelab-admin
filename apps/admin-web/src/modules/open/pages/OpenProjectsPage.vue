<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import { ApiClientError } from '@digitalscopelab/api-client'

import AdminLayout from '@/layouts/AdminLayout.vue'
import BarList from '@/components/charts/BarList.vue'
import DonutChart from '@/components/charts/DonutChart.vue'
import {
  createOpenProject,
  getOpenOverview,
  listOpenProjects,
  listOpenDeployments,
  type OpenDeployment,
  type OpenAdminOverviewData,
  type OpenProjectDetail,
} from '@/api/open'

/**
 * Open 开源台 · 项目列表 v2（本地美化轮）：
 * 顶部一行紧凑统计条 + 主体双栏（左项目表 / 右状态环形 + 下载 Top 榜）——
 * 三类信息（指标/构成/排名）混排，不再四张同构卡片铺满一行。
 */

const router = useRouter()

const projects = ref<OpenProjectDetail[]>([])
const overview = ref<OpenAdminOverviewData | null>(null)
const deployments = ref<OpenDeployment[]>([])
const deploymentError = ref<string | null>(null)
const deploymentLabels: Record<string, string> = {
  QUEUED: '等待构建',
  BUILDING: '构建中',
  READY: '工件就绪，未部署',
  DEPLOYING: '部署验证中',
  VERIFIED: '已验证生效',
  FAILED: '失败',
  SUPERSEDED: '已被新任务取代',
}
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
    deploymentError.value = null
    try {
      deployments.value = (await listOpenDeployments()).items
    } catch {
      deploymentError.value = '部署记录暂不可用，不能据此判断网站已更新'
    }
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

/* 右栏：状态构成 */
const statusData = computed(() => [
  { label: '已上架', value: overview.value?.projects.published ?? 0 },
  { label: '草稿', value: overview.value?.projects.draft ?? 0 },
])

/* 右栏：下载 Top 5 */
const downloadTop = computed(() =>
  [...projects.value]
    .filter((project) => project.totalDownloads > 0)
    .sort((a, b) => b.totalDownloads - a.totalDownloads)
    .slice(0, 5)
    .map((project) => ({ label: project.name, value: project.totalDownloads })),
)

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
      <section class="op__panel op__deployments" aria-label="网站部署记录">
        <h2 class="op__section-label">网站部署记录</h2>
        <p>内容上架与网站生效分开记录；只有“已验证生效”表示对应环境完成部署。</p>
        <p v-if="deploymentError" role="alert">{{ deploymentError }}</p>
        <p v-else-if="deployments.length === 0">暂无部署记录，当前网站版本尚未核验。</p>
        <ul v-else>
          <li v-for="job in deployments" :key="job.id">
            #{{ job.id }} · {{ job.targetEnvironment }} ·
            {{ deploymentLabels[job.status] ?? job.status }} · {{ job.createdAt
            }}<span v-if="job.verifiedAt"> · 生效 {{ job.verifiedAt }}</span>
            <span v-if="job.error"> · {{ job.error }}</span>
          </li>
        </ul>
        <button class="op__ghost" type="button" :disabled="loading" @click="load">刷新状态</button>
      </section>
      <div v-if="loading" class="op__empty">加载中…</div>

      <template v-else>
        <!-- 紧凑统计条：一行五指标，不再四卡铺满 -->
        <div class="op__strip adm-rise-in">
          <span class="op__strip-item">
            <b>{{ overview?.projects.total ?? 0 }}</b> 项目
            <small
              >上架 {{ overview?.projects.published ?? 0 }} · 草稿
              {{ overview?.projects.draft ?? 0 }}</small
            >
          </span>
          <span class="op__strip-sep" aria-hidden="true" />
          <span class="op__strip-item">
            <b>{{ overview?.releases.total ?? 0 }}</b> 版本
            <small>已上架 {{ overview?.releases.published ?? 0 }}</small>
          </span>
          <span class="op__strip-sep" aria-hidden="true" />
          <span class="op__strip-item">
            <b>{{ overview?.artifacts.total ?? 0 }}</b> 发行包
            <small>{{ formatBytes(overview?.artifacts.totalBytes ?? 0) }}</small>
          </span>
          <span class="op__strip-sep" aria-hidden="true" />
          <span class="op__strip-item">
            <b>{{ overview?.artifacts.totalDownloads ?? 0 }}</b> 累计下载
          </span>
          <span class="op__strip-actions">
            <button class="op__primary" type="button" @click="showCreate = true">新建项目</button>
          </span>
        </div>

        <div v-if="showCreate" class="op__create adm-rise-in">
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

        <!-- 主体双栏：左项目表 / 右状态环形 + 下载榜 -->
        <div class="op__main">
          <section class="op__panel adm-rise-in">
            <p class="op__section-label">全部项目</p>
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
                    <span
                      class="op__badge"
                      :class="{
                        'op__badge--published': project.status === 'PUBLISHED',
                        'op__badge--archived': project.status === 'ARCHIVED',
                      }"
                    >
                      {{ statusLabel(project.status) }}
                    </span>
                  </td>
                  <td class="op__num">{{ project.latestVersion ?? '—' }}</td>
                  <td class="op__num">{{ project.artifactCount }}</td>
                  <td class="op__num">{{ project.totalDownloads }}</td>
                  <td class="op__muted">{{ formatDate(project.updatedAt) }}</td>
                  <td>
                    <RouterLink class="op__link" :to="`/open/projects/${project.id}`"
                      >编辑</RouterLink
                    >
                  </td>
                </tr>
              </tbody>
            </table>
            <p v-else class="op__empty">{{ emptyHint }}</p>
          </section>

          <aside class="op__side">
            <section class="op__panel adm-rise-in">
              <p class="op__section-label">项目状态构成</p>
              <DonutChart :data="statusData" caption="项目总数" :max-segments="2" />
            </section>
            <section class="op__panel adm-rise-in">
              <p class="op__section-label">下载排行</p>
              <BarList v-if="downloadTop.length > 0" :data="downloadTop" unit="次" />
              <p v-else class="op__empty">尚无下载记录</p>
            </section>
          </aside>
        </div>
      </template>
    </div>
  </AdminLayout>
</template>

<style scoped>
.op {
  display: grid;
  gap: 16px;
  font-size: 14px;
}

/* 统计条 */
.op__strip {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 13px 18px;
  border: 1px solid var(--ds-color-line);
  border-radius: var(--ds-radius-lg);
  background-color: var(--ds-color-surface);
  box-shadow: var(--adm-shadow-card, var(--ds-shadow-sm));
  flex-wrap: wrap;
}

.op__strip-item {
  display: grid;
  gap: 1px;
  font-size: 12px;
  color: var(--ds-color-text-muted);
}

.op__strip-item b {
  font-size: 19px;
  font-weight: 750;
  letter-spacing: -0.01em;
  color: var(--ds-color-text);
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}

.op__strip-item small {
  font-size: 11px;
}

.op__strip-sep {
  width: 1px;
  height: 30px;
  background: var(--ds-color-line);
}

.op__strip-actions {
  margin-left: auto;
}

.op__primary {
  padding: 8px 16px;
  border: none;
  border-radius: 8px;
  background: var(--ds-color-primary);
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
  border: 1px dashed var(--ds-color-line);
  border-radius: var(--ds-radius-lg);
  background-color: var(--ds-color-surface);
  padding: 16px;
  display: grid;
  gap: 14px;
}

.op__section-label {
  margin: 0 0 12px;
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.1em;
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
  background: var(--adm-bg-canvas, var(--ds-color-canvas));
  font-size: 13.5px;
  color: var(--ds-color-text);
}

.op__form-actions {
  display: flex;
  gap: 10px;
}

/* 主体双栏 */
.op__main {
  display: grid;
  grid-template-columns: 1.7fr 1fr;
  gap: 14px;
  align-items: start;
}

@media (max-width: 1080px) {
  .op__main {
    grid-template-columns: 1fr;
  }
}

.op__side {
  display: grid;
  gap: 14px;
}

.op__panel {
  border: 1px solid var(--ds-color-line);
  border-radius: var(--ds-radius-lg);
  background-color: var(--ds-color-surface);
  box-shadow: var(--adm-shadow-card, var(--ds-shadow-sm));
  padding: 16px 18px;
  min-width: 0;
}

.op__deployments {
  font-size: 13px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.op__deployments ul {
  padding-left: 20px;
}

.op__table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13.5px;
}

.op__table th {
  text-align: left;
  padding: 9px 12px;
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.06em;
  color: var(--ds-color-text-muted);
  border-bottom: 1px solid var(--ds-color-line);
}

.op__table td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--ds-color-line);
}

.op__table tr:last-child td {
  border-bottom: none;
}

.op__link {
  color: var(--ds-color-primary);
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
  border-color: color-mix(in srgb, var(--adm-status-ok) 45%, transparent);
  background: var(--adm-status-ok-bg);
  color: var(--adm-status-ok);
  font-weight: 600;
}

.op__badge--archived {
  color: var(--ds-color-text-muted);
}

.op__empty {
  margin: 0;
  font-size: 13px;
  color: var(--ds-color-text-muted);
}

.op__error {
  margin: 0;
  padding: 10px 12px;
  border: 1px solid color-mix(in srgb, var(--adm-status-danger) 40%, transparent);
  border-radius: 8px;
  background: var(--adm-status-danger-bg);
  color: var(--adm-status-danger);
  font-size: 13px;
}
</style>
