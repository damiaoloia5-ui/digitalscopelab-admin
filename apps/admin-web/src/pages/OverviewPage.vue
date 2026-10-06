<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import { ApiClientError } from '@digitalscopelab/api-client'
import type { AdminOverviewData } from '@digitalscopelab/types'
import {
  Activity,
  FolderKanban,
  Globe,
  PackageOpen,
  PenLine,
  Radar,
  Shapes,
  TrendingUp,
  Users,
  Workflow,
  Wrench,
  type LucideIcon,
} from 'lucide-vue-next'

import { getOverview, listAuditLogs } from '@/api/platform'
import { getEcoOverview, type EcoOverviewCard } from '@/api/eco-overview'
import AdminLayout from '@/layouts/AdminLayout.vue'
import DonutChart from '@/components/charts/DonutChart.vue'
import { diagramTypeLabel } from '@/modules/diagram/labels'
import { products } from '@/registry/products'

/**
 * 生态总览 v2（本地美化轮）：五类信息混排，避免同类大块堆叠——
 * ① 指标砖（总量+今日增量） ② 环形分布（图表类型构成）
 * ③ 今日新增纵列 ④ 最近操作活动流 ⑤ 产品模块快捷入口。
 */

interface AuditRow {
  id: string
  adminName: string | null
  product: string
  action: string
  createdAt: string
}

const router = useRouter()

const overview = ref<AdminOverviewData | null>(null)
const ecoCards = ref<EcoOverviewCard[]>([])
const ecoError = ref<string | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)
const audits = ref<AuditRow[]>([])

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null
  try {
    const [ov, log] = await Promise.all([getOverview(), listAuditLogs().catch(() => null)])
    overview.value = ov
    // W1.1/C16：生态健康概览（独立降级——不阻塞主总览）
    try {
      const eco = await getEcoOverview()
      ecoCards.value = eco.cards
    } catch (ecoThrown) {
      ecoError.value = ecoThrown instanceof Error ? ecoThrown.message : '生态概览不可用'
    }
    const items = (log as { items?: Array<Record<string, unknown>> } | null)?.items ?? []
    audits.value = items.slice(0, 6).map((row) => ({
      id: String(row.id),
      adminName: typeof row.adminName === 'string' ? row.adminName : null,
      product: String(row.product),
      action: String(row.action),
      createdAt: String(row.createdAt ?? ''),
    }))
  } catch (thrown) {
    if (thrown instanceof ApiClientError && thrown.status === 403) {
      void router.replace('/login')
      return
    }
    loadError.value = thrown instanceof ApiClientError ? thrown.message : '加载失败'
  } finally {
    loading.value = false
  }
}

/* ① 指标砖 */
const stats = computed(() => [
  {
    key: 'users',
    icon: Users,
    label: '用户',
    value: overview.value?.users.total ?? 0,
    delta: overview.value?.users.createdToday ?? 0,
    sub: `封禁 ${overview.value?.users.banned ?? 0}`,
  },
  {
    key: 'projects',
    icon: FolderKanban,
    label: '项目',
    value: overview.value?.projects.total ?? 0,
    delta: overview.value?.projects.createdToday ?? 0,
    sub: 'Diagram 云端项目',
  },
  {
    key: 'diagrams',
    icon: Shapes,
    label: '图表',
    value: overview.value?.diagrams.total ?? 0,
    delta: overview.value?.diagrams.createdToday ?? 0,
    sub: '十种图型累计',
  },
  {
    key: 'sessions',
    icon: Activity,
    label: '活跃会话',
    value: overview.value?.sessions.active ?? 0,
    delta: null,
    sub: '当前有效登录',
  },
])

/* ② 环形分布数据 */
const donutData = computed(() =>
  (overview.value?.diagrams.byType ?? []).map((entry) => ({
    label: diagramTypeLabel(entry.type),
    value: entry.count,
  })),
)

/* ③ 今日新增纵列 */
const todayRows = computed(() => [
  { label: '新用户', value: overview.value?.users.createdToday ?? 0 },
  { label: '新项目', value: overview.value?.projects.createdToday ?? 0 },
  { label: '新图表', value: overview.value?.diagrams.createdToday ?? 0 },
])

/* ⑤ 产品模块入口（registry 驱动；真实模块才出现） */
const MODULE_ICONS: Record<string, LucideIcon> = {
  workflow: Workflow,
  radar: Radar,
  'pen-line': PenLine,
  globe: Globe,
  wrench: Wrench,
  'package-open': PackageOpen,
}
const modules = computed(() =>
  products.map((product) => ({
    id: product.id,
    name: product.name,
    nameZh: product.nameZh,
    tagline: product.tagline,
    landing: product.landing,
    icon: MODULE_ICONS[product.icon] ?? Globe,
  })),
)

const PRODUCT_LABEL: Record<string, string> = {
  platform: '平台',
  diagram: 'Diagram',
  blog: 'Blog',
  main: 'Main',
  intelligence: 'Intel',
  tools: 'Tools',
  open: 'Open',
}

function formatTime(iso: string): string {
  if (iso.length === 0) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('zh-CN', { dateStyle: 'short', timeStyle: 'short' })
}

/** W1.1/C16：六面卡中文名 */
function ecoCardLabel(id: EcoOverviewCard['id']): string {
  const map: Record<EcoOverviewCard['id'], string> = {
    diagram: 'Diagram',
    blog: 'Blog',
    tools: 'Tools',
    intelligence: 'Intelligence',
    api: 'API',
    database: 'Database',
  }
  return map[id] ?? id
}

onMounted(() => void load())
</script>

<template>
  <AdminLayout>
    <template #heading>概览</template>

    <div v-if="loading" class="loading">加载中…</div>
    <p v-else-if="loadError !== null" class="error">{{ loadError }}</p>

    <div v-else class="overview">
      <!-- ⓪ W1.1/C16：生态健康概览（六面状态卡，只读；单源失败=灰态） -->
      <section v-if="ecoCards.length > 0 || ecoError !== null" class="overview__eco adm-rise-in">
        <p class="overview__panel-label">生态健康</p>
        <div class="overview__eco-grid">
          <div
            v-for="card in ecoCards"
            :key="card.id"
            class="overview__eco-card"
            :data-status="card.status"
          >
            <span class="overview__eco-dot" aria-hidden="true" />
            <span class="overview__eco-name">{{ ecoCardLabel(card.id) }}</span>
            <span class="overview__eco-detail">{{ card.detail }}</span>
          </div>
        </div>
        <p v-if="ecoError !== null" class="overview__eco-error">{{ ecoError }}</p>
      </section>

      <!-- ① 指标砖 -->
      <div class="overview__grid">
        <div
          v-for="(stat, index) in stats"
          :key="stat.key"
          class="overview__stat adm-rise-in"
          :style="{ '--i': index }"
        >
          <span class="overview__stat-icon" aria-hidden="true">
            <component :is="stat.icon" :size="17" :stroke-width="2" />
          </span>
          <div class="overview__stat-body">
            <span class="overview__stat-label">{{ stat.label }}</span>
            <span class="overview__stat-value">{{ stat.value }}</span>
            <span class="overview__stat-sub">
              <span v-if="stat.delta !== null" class="overview__delta">
                <TrendingUp :size="11" /> 今日 +{{ stat.delta }}
              </span>
              <span class="overview__stat-note">{{ stat.sub }}</span>
            </span>
          </div>
        </div>
      </div>

      <!-- ②③④ 三类分析面板混排 -->
      <div class="overview__deck">
        <section class="overview__panel adm-rise-in" :style="{ '--i': 4 }">
          <p class="overview__panel-label">图表类型分布</p>
          <DonutChart :data="donutData" caption="图表总数" />
        </section>

        <section class="overview__panel adm-rise-in" :style="{ '--i': 5 }">
          <p class="overview__panel-label">今日新增</p>
          <ul class="overview__today">
            <li v-for="row in todayRows" :key="row.label" class="overview__today-row">
              <span class="overview__today-label">{{ row.label }}</span>
              <span class="overview__today-value">+{{ row.value }}</span>
            </li>
          </ul>
          <p class="overview__today-note">数据每日 0 点起算（服务器时区）</p>
        </section>

        <section class="overview__panel adm-rise-in" :style="{ '--i': 6 }">
          <p class="overview__panel-label">最近操作</p>
          <ul v-if="audits.length > 0" class="overview__audits">
            <li v-for="row in audits" :key="row.id" class="overview__audit">
              <span class="overview__audit-product">{{
                PRODUCT_LABEL[row.product] ?? row.product
              }}</span>
              <span class="overview__audit-action">{{ row.action }}</span>
              <span class="overview__audit-meta">
                {{ row.adminName ?? '—' }} · {{ formatTime(row.createdAt) }}
              </span>
            </li>
          </ul>
          <p v-else class="overview__empty">暂无操作记录</p>
          <RouterLink class="overview__more" to="/audit">查看全部审计日志 →</RouterLink>
        </section>
      </div>

      <!-- ⑤ 产品模块入口 -->
      <section class="overview__panel adm-rise-in" :style="{ '--i': 7 }">
        <p class="overview__panel-label">产品模块</p>
        <div class="overview__modules">
          <RouterLink
            v-for="module in modules"
            :key="module.id"
            class="overview__module"
            :to="module.landing"
          >
            <span class="overview__module-icon" aria-hidden="true">
              <component :is="module.icon" :size="16" :stroke-width="2" />
            </span>
            <span class="overview__module-name">{{ module.nameZh }}</span>
            <span class="overview__module-tagline">{{ module.tagline }}</span>
          </RouterLink>
        </div>
      </section>
    </div>
  </AdminLayout>
</template>

<style scoped>
.loading {
  padding: 60px 0;
  text-align: center;
  color: var(--ds-color-text-muted);
}

.error {
  padding: 14px;
  border: 1px solid var(--adm-status-danger);
  background-color: var(--adm-status-danger-bg);
  color: var(--adm-status-danger);
  border-radius: var(--ds-radius-sm);
  font-size: 13px;
}

.overview {
  display: grid;
  gap: 16px;
}

/* W1.1/C16：生态健康概览六卡 */
.overview__eco {
  border: 1px solid var(--ds-color-line);
  border-radius: var(--ds-radius-md);
  background: var(--ds-color-surface);
  padding: 14px 16px 10px;
}

.overview__eco-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 10px;
}

.overview__eco-card {
  display: grid;
  grid-template-columns: auto 1fr;
  grid-template-rows: auto auto;
  column-gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--ds-color-line);
  border-radius: var(--ds-radius-sm);
  font-size: 12.5px;
  background: var(--ds-color-canvas);
}

.overview__eco-dot {
  grid-row: 1 / 3;
  width: 8px;
  height: 8px;
  border-radius: 999px;
  margin-top: 4px;
}

.overview__eco-card[data-status='up'] .overview__eco-dot {
  background: var(--adm-status-online, #22c55e);
}

.overview__eco-card[data-status='degraded'] .overview__eco-dot {
  background: var(--adm-status-beta, #f59e0b);
}

.overview__eco-card[data-status='unknown'] .overview__eco-dot {
  background: var(--ds-color-text-muted);
}

.overview__eco-name {
  font-weight: 600;
  color: var(--ds-color-text);
}

.overview__eco-detail {
  grid-column: 2;
  color: var(--ds-color-text-muted);
  font-size: 12px;
  line-height: 1.4;
}

.overview__eco-error {
  margin-top: 8px;
  font-size: 12px;
  color: var(--adm-status-danger);
}

/* ① 指标砖 */
.overview__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 14px;
}

.overview__stat {
  position: relative;
  overflow: hidden;
  background-color: var(--ds-color-surface);
  border: 1px solid var(--ds-color-line);
  border-radius: var(--ds-radius-lg);
  box-shadow: var(--adm-shadow-card, var(--ds-shadow-sm));
  padding: 16px 18px;
  display: flex;
  align-items: flex-start;
  gap: 13px;
  transition:
    border-color 0.16s var(--adm-ease-out, ease),
    box-shadow 0.16s var(--adm-ease-out, ease),
    transform 0.16s var(--adm-ease-spring, ease);
}

.overview__stat:hover {
  border-color: color-mix(in srgb, var(--ds-color-primary) 38%, var(--ds-color-line));
  box-shadow: var(--adm-shadow-card-hover, var(--ds-shadow-md));
  transform: translateY(-2px);
}

.overview__stat::after {
  content: '';
  position: absolute;
  top: -34px;
  right: -34px;
  width: 96px;
  height: 96px;
  border-radius: 50%;
  background: radial-gradient(circle, var(--ds-color-primary-soft), transparent 70%);
  pointer-events: none;
}

.overview__stat-icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  color: var(--ds-color-primary);
  background: var(--adm-status-info-bg);
  border: 1px solid color-mix(in srgb, var(--ds-color-primary) 22%, transparent);
}

.overview__stat-body {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.overview__stat-label {
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--ds-color-text-muted);
}

.overview__stat-value {
  font-size: 27px;
  font-weight: 750;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  line-height: 1.15;
  color: var(--ds-color-text);
}

.overview__stat-sub {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11.5px;
}

.overview__delta {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 7px;
  border-radius: 999px;
  color: var(--adm-status-ok);
  background: var(--adm-status-ok-bg);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.overview__stat-note {
  color: var(--ds-color-text-muted);
}

/* ②③④ 混排面板 */
.overview__deck {
  display: grid;
  grid-template-columns: 1.25fr 0.7fr 1.1fr;
  gap: 14px;
}

@media (max-width: 1180px) {
  .overview__deck {
    grid-template-columns: 1fr 1fr;
  }
  .overview__deck .overview__panel:first-child {
    grid-column: 1 / -1;
  }
}

@media (max-width: 760px) {
  .overview__deck {
    grid-template-columns: 1fr;
  }
}

.overview__panel {
  border: 1px solid var(--ds-color-line);
  border-radius: var(--ds-radius-lg);
  background-color: var(--ds-color-surface);
  box-shadow: var(--adm-shadow-card, var(--ds-shadow-sm));
  padding: 16px 18px;
  min-width: 0;
}

.overview__panel-label {
  margin: 0 0 14px;
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ds-color-text-muted);
}

/* ③ 今日新增纵列 */
.overview__today {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
}

.overview__today-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 10px 2px;
  border-top: 1px solid var(--ds-color-line);
}

.overview__today-row:first-child {
  border-top: none;
}

.overview__today-label {
  font-size: 13px;
  color: var(--ds-color-text-secondary);
}

.overview__today-value {
  font-size: 19px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--adm-status-ok);
}

.overview__today-note {
  margin: 10px 0 0;
  font-size: 11px;
  color: var(--ds-color-text-muted);
}

/* ④ 活动流 */
.overview__audits {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
}

.overview__audit {
  display: grid;
  grid-template-columns: 52px 1fr;
  grid-template-rows: auto auto;
  gap: 2px 10px;
  padding: 8px 2px;
  border-top: 1px solid var(--ds-color-line);
  font-size: 13px;
}

.overview__audit:first-child {
  border-top: none;
}

.overview__audit-product {
  grid-row: span 2;
  align-self: center;
  justify-self: center;
  font-size: 11px;
  font-weight: 650;
  color: var(--ds-color-primary);
  border: 1px solid color-mix(in srgb, var(--ds-color-primary) 30%, transparent);
  border-radius: 6px;
  padding: 2px 6px;
  background: var(--adm-status-info-bg);
}

.overview__audit-action {
  font-weight: 550;
  font-family: var(--ds-font-mono, ui-monospace, monospace);
  font-size: 12.5px;
}

.overview__audit-meta {
  font-size: 11.5px;
  color: var(--ds-color-text-muted);
}

.overview__empty {
  margin: 8px 0 0;
  font-size: 12.5px;
  color: var(--ds-color-text-muted);
}

.overview__more {
  display: inline-block;
  margin-top: 12px;
  font-size: 12.5px;
  color: var(--ds-color-primary);
  text-decoration: none;
}

.overview__more:hover {
  color: var(--ds-color-primary-strong);
}

/* ⑤ 模块入口 */
.overview__modules {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
  gap: 11px;
}

.overview__module {
  position: relative;
  display: grid;
  grid-template-columns: auto 1fr;
  grid-template-rows: auto auto;
  gap: 2px 10px;
  padding: 13px 14px;
  border: 1px solid var(--ds-color-line);
  border-radius: var(--ds-radius-md, 10px);
  background: var(--adm-bg-raised, var(--ds-color-canvas));
  text-decoration: none;
  color: inherit;
  transition:
    border-color 0.16s var(--adm-ease-out, ease),
    transform 0.16s var(--adm-ease-spring, ease),
    box-shadow 0.16s var(--adm-ease-out, ease);
}

.overview__module:hover {
  border-color: color-mix(in srgb, var(--ds-color-primary) 40%, var(--ds-color-line));
  transform: translateY(-2px);
  box-shadow: var(--adm-shadow-card, var(--ds-shadow-sm));
}

.overview__module-icon {
  grid-row: span 2;
  align-self: center;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  color: var(--ds-color-primary);
  background: var(--adm-status-info-bg);
}

.overview__module-name {
  font-size: 13.5px;
  font-weight: 650;
}

.overview__module-tagline {
  font-size: 11.5px;
  color: var(--ds-color-text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
