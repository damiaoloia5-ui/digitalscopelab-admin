<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'

import { ApiClientError } from '@digitalscopelab/api-client'

import AdminLayout from '@/layouts/AdminLayout.vue'
import {
  getIntelOverview,
  listIntelBriefs,
  listIntelJobs,
  triggerIntelJob,
  publishIntelBrief,
  unpublishIntelBrief,
  createIntelSource,
  deleteIntelSource,
  listIntelSources,
  updateIntelSource,
  type IntelJobKind,
  type IntelSource,
  type IntelSourceInput,
  type IntelSourceType,
  type IntelSourceTier,
} from '@/api/intelligence'

/**
 * Intelligence 运营面（Round-2 §10 重构：运营优先）。
 * 首屏回答两个问题：「Intelligence 现在健康吗？」「有什么需要处理？」——
 * 摘要卡（健康/异常源、运行中/今日作业）→ 需要关注（异常源 + 失败作业）→
 * 触发器与明细表（源健康/作业/简报）→ 系统字段（overview 原始键值）。
 * 全部消费真实 Core API 代理；无假指标、无假历史。
 * V0.14 #4：源管理（CRUD + 启停 + 可靠性评分）落地，sources 结束 seed-only。
 */

const overview = ref<Record<string, unknown> | null>(null)
const jobs = ref<Array<Record<string, unknown>>>([])
const briefs = ref<Array<Record<string, unknown>>>([])
const sources = ref<IntelSource[]>([])
const loading = ref(true)
const loadError = ref<string | null>(null)
const actionBusy = ref<string | null>(null)
const actionMessage = ref<string | null>(null)

/** INTEL-SOURCE-HEALTH：源健康（与 server overview 同一公式；V0.14 起直接从 sources 计算） */
function healthOf(row: {
  consecutiveFailures: number
  lastStatus: string | null
  isActive: boolean
}): string {
  if (row.consecutiveFailures >= 3) return 'FUSED'
  if (row.lastStatus === 'FAILED') return 'FAILED'
  if (row.lastStatus === 'PARTIAL') return 'DEGRADED'
  return row.isActive ? 'OK' : 'DISABLED'
}

const HEALTH_TONE: Record<string, string> = {
  OK: 'intel__health--ok',
  DEGRADED: 'intel__health--degraded',
  FAILED: 'intel__health--failed',
  FUSED: 'intel__health--fused',
  DISABLED: 'intel__health--disabled',
}

const PROBLEM_HEALTH = new Set(['DEGRADED', 'FAILED', 'FUSED'])

const JOB_BUTTONS: Array<{ kind: IntelJobKind; label: string; desc: string }> = [
  { kind: 'FETCH', label: 'Fetch', desc: 'RSS 采集（信源 → 队列）' },
  { kind: 'ENRICH', label: 'Enrich', desc: 'AI 富化（需 AI_API_KEY）' },
  { kind: 'SCORE', label: 'Score', desc: '重要性评分（heuristic-v2）' },
  { kind: 'TREND', label: 'Trend', desc: '主题趋势快照' },
  { kind: 'BRIEF', label: 'Brief', desc: '生成当日简报草稿' },
]

const aiConfigured = ref<boolean | null>(null)

/** §10 摘要：健康源 / 异常源（真实 sources 计算） */
const sourceHealthView = computed(() =>
  sources.value.map((row) => ({ ...row, health: healthOf(row) })),
)
const healthyCount = computed(
  () => sourceHealthView.value.filter((row) => row.health === 'OK').length,
)
const problemSources = computed(() =>
  sourceHealthView.value.filter((row) => PROBLEM_HEALTH.has(row.health)),
)

/** 作业状态摘要：运行中 / 今日作业 / 近期失败（真实 jobs 列表计算） */
function jobStatus(job: Record<string, unknown>): string {
  return typeof job.status === 'string' ? job.status : ''
}

function jobCreatedDate(job: Record<string, unknown>): string {
  const raw = job.createdAt ?? job.startedAt
  return typeof raw === 'string' ? raw.slice(0, 10) : ''
}

const todayKey = new Date().toISOString().slice(0, 10)
const runningJobs = computed(() => jobs.value.filter((job) => jobStatus(job) === 'RUNNING'))
const todayJobCount = computed(
  () => jobs.value.filter((job) => jobCreatedDate(job) === todayKey).length,
)
const failedJobs = computed(() =>
  jobs.value
    .filter((job) => jobStatus(job) === 'FAILED' || jobStatus(job) === 'PARTIAL')
    .slice(0, 5),
)

/* ---------------- 源管理（V0.14 #4） ---------------- */

const SOURCE_TYPES: IntelSourceType[] = ['RSS', 'API', 'MANUAL']
const SOURCE_TIERS: IntelSourceTier[] = ['T1', 'T2', 'T3']

const sourceFormOpen = ref(false)
/** null = 新建；数字 = 编辑该源 */
const editingSourceId = ref<number | null>(null)
const sourceForm = reactive({
  code: '',
  name: '',
  homeUrl: '',
  feedUrl: '',
  type: 'RSS' as IntelSourceType,
  tier: 'T2' as IntelSourceTier,
  language: 'en',
  reliabilityScore: '',
  isActive: true,
})
const sourceFormBusy = ref(false)
const sourceFormError = ref<string | null>(null)

function openCreateSource(): void {
  editingSourceId.value = null
  sourceForm.code = ''
  sourceForm.name = ''
  sourceForm.homeUrl = ''
  sourceForm.feedUrl = ''
  sourceForm.type = 'RSS'
  sourceForm.tier = 'T2'
  sourceForm.language = 'en'
  sourceForm.reliabilityScore = ''
  sourceForm.isActive = true
  sourceFormError.value = null
  sourceFormOpen.value = true
}

function openEditSource(row: IntelSource): void {
  editingSourceId.value = row.id
  sourceForm.code = row.code
  sourceForm.name = row.name
  sourceForm.homeUrl = row.homeUrl
  sourceForm.feedUrl = row.feedUrl ?? ''
  sourceForm.type = row.type
  sourceForm.tier = row.tier
  sourceForm.language = row.language
  sourceForm.reliabilityScore = row.reliabilityScore === null ? '' : String(row.reliabilityScore)
  sourceForm.isActive = row.isActive
  sourceFormError.value = null
  sourceFormOpen.value = true
}

function buildSourceInput(): IntelSourceInput {
  const reliability =
    sourceForm.reliabilityScore.trim().length === 0 ? null : Number(sourceForm.reliabilityScore)
  const input: IntelSourceInput = {
    name: sourceForm.name.trim(),
    homeUrl: sourceForm.homeUrl.trim(),
    feedUrl: sourceForm.feedUrl.trim().length === 0 ? null : sourceForm.feedUrl.trim(),
    type: sourceForm.type,
    tier: sourceForm.tier,
    language: sourceForm.language.trim(),
    reliabilityScore: reliability,
    isActive: sourceForm.isActive,
  }
  if (editingSourceId.value === null) {
    input.code = sourceForm.code.trim()
  }
  return input
}

async function submitSourceForm(): Promise<void> {
  sourceFormBusy.value = true
  sourceFormError.value = null
  try {
    const input = buildSourceInput()
    if (editingSourceId.value === null) {
      await createIntelSource(input)
      actionMessage.value = `源 ${input.code} 已创建`
    } else {
      await updateIntelSource(editingSourceId.value, input)
      actionMessage.value = `源 ${sourceForm.code} 已更新`
    }
    sourceFormOpen.value = false
    await load()
  } catch (thrown) {
    sourceFormError.value =
      thrown instanceof ApiClientError ? thrown.message : '保存失败（服务端校验或上游错误）'
  } finally {
    sourceFormBusy.value = false
  }
}

async function toggleSource(row: IntelSource): Promise<void> {
  actionBusy.value = `source-${row.id}`
  actionMessage.value = null
  try {
    await updateIntelSource(row.id, { isActive: !row.isActive })
    actionMessage.value = `源 ${row.code} 已${row.isActive ? '停用' : '启用'}`
    await load()
  } catch (thrown) {
    actionMessage.value = thrown instanceof ApiClientError ? thrown.message : '操作失败'
  } finally {
    actionBusy.value = null
  }
}

async function removeSource(row: IntelSource): Promise<void> {
  actionBusy.value = `source-${row.id}`
  actionMessage.value = null
  try {
    await deleteIntelSource(row.id)
    actionMessage.value = `源 ${row.code} 已删除`
    await load()
  } catch (thrown) {
    actionMessage.value = thrown instanceof ApiClientError ? thrown.message : '删除失败'
  } finally {
    actionBusy.value = null
  }
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null
  try {
    const [ov, jb, br, src] = await Promise.all([
      getIntelOverview(),
      listIntelJobs(),
      listIntelBriefs(),
      listIntelSources(),
    ])
    overview.value = ov as Record<string, unknown>
    // overview 若带 aiConfigured 字段则用于 ENRICH 可用性；未知时保持可点（上游会诚实报错）
    const aiFlag = (ov as { aiConfigured?: boolean }).aiConfigured
    aiConfigured.value = typeof aiFlag === 'boolean' ? aiFlag : null
    jobs.value = ((jb as { items?: Array<Record<string, unknown>> }).items ?? []) as Array<
      Record<string, unknown>
    >
    briefs.value = ((br as { items?: Array<Record<string, unknown>> }).items ?? []) as Array<
      Record<string, unknown>
    >
    sources.value = Array.isArray(src) ? src : []
  } catch (thrown) {
    loadError.value =
      thrown instanceof ApiClientError ? thrown.message : 'Intelligence 运营面加载失败'
  } finally {
    loading.value = false
  }
}

async function runJob(kind: IntelJobKind): Promise<void> {
  actionBusy.value = kind
  actionMessage.value = null
  try {
    await triggerIntelJob(kind)
    actionMessage.value = `${kind} 已触发（结果以上游为准，可在 Jobs 列表刷新查看）`
    await load()
  } catch (thrown) {
    actionMessage.value =
      thrown instanceof ApiClientError ? `${kind} 失败：${thrown.message}` : `${kind} 触发失败`
  } finally {
    actionBusy.value = null
  }
}

async function toggleBrief(date: string, publish: boolean): Promise<void> {
  actionBusy.value = `brief-${date}`
  actionMessage.value = null
  try {
    if (publish) {
      await publishIntelBrief(date)
      actionMessage.value = `${date} 已发布`
    } else {
      await unpublishIntelBrief(date)
      actionMessage.value = `${date} 已下线`
    }
    await load()
  } catch (thrown) {
    actionMessage.value = thrown instanceof ApiClientError ? thrown.message : `${date} 操作失败`
  } finally {
    actionBusy.value = null
  }
}

function briefStatusOf(brief: Record<string, unknown>): string {
  return typeof brief.status === 'string' ? brief.status : '—'
}

function briefDateOf(brief: Record<string, unknown>): string {
  return typeof brief.briefDate === 'string' ? brief.briefDate : '—'
}

onMounted(() => {
  void load()
})
</script>

<template>
  <AdminLayout>
    <template #heading>Intelligence</template>

    <div class="intel">
      <p v-if="loadError !== null" class="intel__error" role="alert">{{ loadError }}</p>
      <div v-if="loading" class="intel__empty">加载中…</div>

      <template v-else>
        <!-- §10 运营状态优先：一眼回答「健康吗 / 有什么要处理」 -->
        <div class="intel__cards">
          <div class="intel__card">
            <p class="intel__card-label">健康源</p>
            <p class="intel__card-value intel__card-value--good">{{ healthyCount }}</p>
          </div>
          <div class="intel__card">
            <p class="intel__card-label">异常源</p>
            <p
              class="intel__card-value"
              :class="problemSources.length > 0 ? 'intel__card-value--alert' : ''"
            >
              {{ problemSources.length }}
            </p>
          </div>
          <div class="intel__card">
            <p class="intel__card-label">运行中作业</p>
            <p class="intel__card-value">{{ runningJobs.length }}</p>
          </div>
          <div class="intel__card">
            <p class="intel__card-label">今日作业</p>
            <p class="intel__card-value">{{ todayJobCount }}</p>
          </div>
        </div>

        <!-- 需要关注：异常源 + 近期失败作业（有内容才出现，不造空区块） -->
        <section
          v-if="problemSources.length > 0 || failedJobs.length > 0"
          class="intel__attention"
          aria-label="需要关注"
        >
          <p class="intel__attention-title">需要关注</p>
          <ul class="intel__attention-list">
            <li v-for="row in problemSources" :key="row.id" class="intel__attention-row">
              <code>{{ row.code }}</code>
              <span class="intel__health-tone" :class="HEALTH_TONE[row.health] ?? ''">
                {{ row.health }}
              </span>
              · 连续失败 {{ row.consecutiveFailures }} 次
              <span v-if="row.lastError !== null" class="intel__attention-error">
                {{ row.lastError }}
              </span>
            </li>
            <li
              v-for="(job, index) in failedJobs"
              :key="`failed-${index}`"
              class="intel__attention-row"
            >
              <code>{{ job.kind ?? job.jobKind ?? 'job' }}</code>
              作业 {{ jobStatus(job) }}
              <span v-if="job.error !== undefined" class="intel__attention-error">
                {{ String(job.error) }}
              </span>
            </li>
          </ul>
        </section>

        <!-- Jobs：触发 + 最近作业（真实列表） -->
        <section class="intel__section">
          <p class="intel__label">jobs · trigger</p>
          <div class="intel__jobs">
            <button
              v-for="job in JOB_BUTTONS"
              :key="job.kind"
              type="button"
              class="intel__job"
              :disabled="actionBusy !== null"
              :title="job.desc"
              @click="runJob(job.kind)"
            >
              <span class="intel__job-kind">{{ job.kind }}</span>
              <span class="intel__job-desc">
                {{
                  job.kind === 'ENRICH' && aiConfigured === false
                    ? 'Unavailable · AI not configured'
                    : job.desc
                }}
              </span>
            </button>
          </div>
          <p v-if="actionMessage !== null" class="intel__action" role="status">
            {{ actionMessage }}
          </p>
          <div v-if="jobs.length > 0" class="intel__list">
            <div v-for="(job, i) in jobs.slice(0, 8)" :key="i" class="intel__row">
              <span class="mono">{{ job.kind ?? job.jobKind ?? '—' }}</span>
              <span>{{ job.status ?? '—' }}</span>
              <span class="intel__dim">{{ String(job.createdAt ?? job.startedAt ?? '') }}</span>
            </div>
          </div>
          <p v-else class="intel__empty">暂无作业记录</p>
        </section>

        <!-- 源管理（V0.14 #4：CRUD + 启停 + 可靠性评分；健康度与明细合并一表） -->
        <section class="intel__section">
          <div class="intel__section-head">
            <p class="intel__label">数据源 · 管理</p>
            <button type="button" class="intel__mini" @click="openCreateSource">＋ 新建源</button>
          </div>

          <div v-if="sourceFormOpen" class="intel__source-form" data-testid="intel-source-form">
            <p class="intel__source-form-title">
              {{ editingSourceId === null ? '新建数据源' : `编辑源 · ${sourceForm.code}` }}
            </p>
            <div class="intel__form-grid">
              <label v-if="editingSourceId === null" class="intel__field">
                <span>代码（kebab，唯一）</span>
                <input v-model="sourceForm.code" placeholder="hackernews" />
              </label>
              <label class="intel__field">
                <span>名称</span>
                <input v-model="sourceForm.name" placeholder="Hacker News" />
              </label>
              <label class="intel__field">
                <span>主页 URL</span>
                <input v-model="sourceForm.homeUrl" placeholder="https://example.com" />
              </label>
              <label class="intel__field">
                <span>Feed URL（RSS 必填）</span>
                <input v-model="sourceForm.feedUrl" placeholder="https://example.com/rss" />
              </label>
              <label class="intel__field">
                <span>类型</span>
                <select v-model="sourceForm.type">
                  <option v-for="t in SOURCE_TYPES" :key="t" :value="t">{{ t }}</option>
                </select>
              </label>
              <label class="intel__field">
                <span>层级</span>
                <select v-model="sourceForm.tier">
                  <option v-for="t in SOURCE_TIERS" :key="t" :value="t">{{ t }}</option>
                </select>
              </label>
              <label class="intel__field">
                <span>语言（BCP-47）</span>
                <input v-model="sourceForm.language" placeholder="en / zh-CN" />
              </label>
              <label class="intel__field">
                <span>可靠性 0–100（空=未评定）</span>
                <input v-model="sourceForm.reliabilityScore" placeholder="80" />
              </label>
              <label class="intel__field intel__field--check">
                <input v-model="sourceForm.isActive" type="checkbox" />
                <span>启用（参与抓取）</span>
              </label>
            </div>
            <p v-if="sourceFormError !== null" class="intel__error" role="alert">
              {{ sourceFormError }}
            </p>
            <div class="intel__form-actions">
              <button
                type="button"
                class="intel__mini"
                :disabled="sourceFormBusy"
                @click="sourceFormOpen = false"
              >
                取消
              </button>
              <button
                type="button"
                class="intel__mini intel__mini--solid"
                :disabled="sourceFormBusy"
                @click="submitSourceForm"
              >
                {{ sourceFormBusy ? '保存中…' : '保存' }}
              </button>
            </div>
          </div>

          <table
            v-if="sourceHealthView.length > 0"
            class="intel__health"
            data-testid="intel-sources-table"
          >
            <thead>
              <tr>
                <th>代码 / 名称</th>
                <th>类型 / 层级</th>
                <th>可靠性</th>
                <th>文章</th>
                <th>健康度</th>
                <th>最近抓取</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in sourceHealthView" :key="row.id">
                <td class="intel__health-code">
                  {{ row.code }}
                  <span class="intel__dim">{{ row.name }}</span>
                </td>
                <td>{{ row.type }} · {{ row.tier }} · {{ row.language }}</td>
                <td>{{ row.reliabilityScore === null ? '—' : row.reliabilityScore }}</td>
                <td>{{ row.articleCount }}</td>
                <td>
                  <span class="intel__health-tone" :class="HEALTH_TONE[row.health] ?? ''">
                    {{ row.health }}
                  </span>
                </td>
                <td>
                  {{
                    row.lastFetchedAt !== null ? new Date(row.lastFetchedAt).toLocaleString() : '—'
                  }}
                </td>
                <td class="intel__source-actions">
                  <button type="button" class="intel__mini" @click="openEditSource(row)">
                    编辑
                  </button>
                  <button
                    type="button"
                    class="intel__mini"
                    :disabled="actionBusy !== null"
                    @click="toggleSource(row)"
                  >
                    {{ row.isActive ? '停用' : '启用' }}
                  </button>
                  <button
                    type="button"
                    class="intel__mini intel__mini--ghost"
                    :disabled="actionBusy !== null || row.articleCount > 0"
                    :title="row.articleCount > 0 ? '已有文章的源禁止删除（用停用）' : '删除'"
                    @click="removeSource(row)"
                  >
                    删除
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
          <p v-else class="intel__empty">暂无数据源——「新建源」录入第一个</p>
        </section>

        <!-- Briefs：查看/发布/下线（真实状态） -->
        <section class="intel__section">
          <p class="intel__label">briefs · publish</p>
          <div v-if="briefs.length > 0" class="intel__list">
            <div v-for="brief in briefs" :key="briefDateOf(brief)" class="intel__row">
              <span class="mono">{{ briefDateOf(brief) }}</span>
              <span :class="briefStatusOf(brief) === 'PUBLISHED' ? 'intel__ok' : 'intel__dim'">
                {{ briefStatusOf(brief) }}
              </span>
              <span class="intel__actions">
                <button
                  v-if="briefStatusOf(brief) !== 'PUBLISHED'"
                  type="button"
                  class="intel__mini"
                  :disabled="actionBusy !== null"
                  @click="toggleBrief(briefDateOf(brief), true)"
                >
                  发布
                </button>
                <button
                  v-else
                  type="button"
                  class="intel__mini intel__mini--ghost"
                  :disabled="actionBusy !== null"
                  @click="toggleBrief(briefDateOf(brief), false)"
                >
                  下线
                </button>
              </span>
            </div>
          </div>
          <p v-else class="intel__empty">暂无简报——触发 BRIEF 作业后生成</p>
        </section>

        <!-- 系统字段（overview 原始键值，调试用，置底不占首屏） -->
        <section class="intel__section">
          <p class="intel__label">system · overview</p>
          <div v-if="overview !== null" class="intel__kv">
            <template v-for="(value, key) in overview" :key="key">
              <div v-if="typeof value !== 'object'" class="intel__kv-row">
                <span class="intel__kv-key">{{ key }}</span>
                <span class="intel__kv-value">{{ value }}</span>
              </div>
            </template>
          </div>
          <p v-else class="intel__empty">overview 无数据</p>
        </section>
      </template>
    </div>
  </AdminLayout>
</template>

<style scoped>
@import '../styles/intelligence.css';
</style>

<style scoped>
.mono {
  font-family: ui-monospace, Consolas, monospace;
  font-size: 12px;
}
</style>
