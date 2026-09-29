<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { ApiClientError } from '@digitalscopelab/api-client'

import AdminLayout from '@/layouts/AdminLayout.vue'
import {
  getIntelOverview,
  listIntelBriefs,
  listIntelJobs,
  triggerIntelJob,
  publishIntelBrief,
  unpublishIntelBrief,
  type IntelJobKind,
} from '@/api/intelligence'

/**
 * Intelligence 运营面（Round-2 §10 重构：运营优先）。
 * 首屏回答两个问题：「Intelligence 现在健康吗？」「有什么需要处理？」——
 * 摘要卡（健康/异常源、运行中/今日作业）→ 需要关注（异常源 + 失败作业）→
 * 触发器与明细表（源健康/作业/简报）→ 系统字段（overview 原始键值）。
 * 全部消费真实 Core API 代理；无假指标、无假历史。
 */

const overview = ref<Record<string, unknown> | null>(null)
const jobs = ref<Array<Record<string, unknown>>>([])
const briefs = ref<Array<Record<string, unknown>>>([])
const loading = ref(true)
const loadError = ref<string | null>(null)
const actionBusy = ref<string | null>(null)
const actionMessage = ref<string | null>(null)

/** INTEL-SOURCE-HEALTH：源健康卡数据（overview.sourceHealth；旧 API 无此字段时空态） */
interface SourceHealthRow {
  id: number
  code: string
  name: string
  isActive: boolean
  lastFetchedAt: string | null
  lastStatus: string | null
  consecutiveFailures: number
  lastError: string | null
  health: string
}
const sourceHealth = ref<SourceHealthRow[]>([])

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
  { kind: 'SCORE', label: 'Score', desc: '重要性评分（heuristic-v1）' },
  { kind: 'TREND', label: 'Trend', desc: '主题趋势快照' },
  { kind: 'BRIEF', label: 'Brief', desc: '生成当日简报草稿' },
]

const aiConfigured = ref<boolean | null>(null)

/** §10 摘要：健康源 / 异常源（真实 sourceHealth 计算） */
const healthyCount = computed(() => sourceHealth.value.filter((row) => row.health === 'OK').length)
const problemSources = computed(() =>
  sourceHealth.value.filter((row) => PROBLEM_HEALTH.has(row.health)),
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

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null
  try {
    const [ov, jb, br] = await Promise.all([getIntelOverview(), listIntelJobs(), listIntelBriefs()])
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
    sourceHealth.value = Array.isArray((ov as { sourceHealth?: SourceHealthRow[] }).sourceHealth)
      ? ((ov as { sourceHealth: SourceHealthRow[] }).sourceHealth ?? [])
      : []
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

        <!-- 源健康明细（§8：双主题可读；保留完整明细表） -->
        <section class="intel__section">
          <p class="intel__label">sources · health</p>
          <table v-if="sourceHealth.length > 0" class="intel__health">
            <thead>
              <tr>
                <th>code</th>
                <th>health</th>
                <th>fails</th>
                <th>last fetched</th>
                <th>last error</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in sourceHealth" :key="row.id">
                <td class="intel__health-code">{{ row.code }}</td>
                <td>
                  <span class="intel__health-tone" :class="HEALTH_TONE[row.health] ?? ''">
                    {{ row.health }}
                  </span>
                </td>
                <td>{{ row.consecutiveFailures }}</td>
                <td>
                  {{
                    row.lastFetchedAt !== null ? new Date(row.lastFetchedAt).toLocaleString() : '—'
                  }}
                </td>
                <td class="intel__health-error" :title="row.lastError ?? ''">
                  {{ row.lastError ?? '—' }}
                </td>
              </tr>
            </tbody>
          </table>
          <p v-else class="intel__empty">
            sourceHealth 无数据（旧版 API？升级 intelligence server）
          </p>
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
