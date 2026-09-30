<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import { ApiClientError } from '@digitalscopelab/api-client'
import type { AdminOverviewData } from '@digitalscopelab/types'

import { getOverview, listAuditLogs } from '@/api/platform'
import AdminLayout from '@/layouts/AdminLayout.vue'
import { diagramTypeLabel } from '@/modules/diagram/labels'

/** 生态总览：用户/项目/图表/会话计数 + 图表分布 + 最近操作（系统状态在 /system/monitoring 与右侧栏） */

interface AuditRow {
  id: string
  adminName: string | null
  product: string
  action: string
  createdAt: string
}

const router = useRouter()

const overview = ref<AdminOverviewData | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)
const audits = ref<AuditRow[]>([])

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null
  try {
    const [ov, log] = await Promise.all([getOverview(), listAuditLogs().catch(() => null)])
    overview.value = ov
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

/** 图表类型分布（真实 byType；纯 CSS 条形，无图表库依赖） */
const typeRows = computed(() => {
  const byType = overview.value?.diagrams.byType ?? []
  const max = Math.max(1, ...byType.map((entry) => entry.count))
  return byType
    .slice()
    .sort((a, b) => b.count - a.count)
    .slice(0, 7)
    .map((entry) => ({
      type: entry.type,
      label: diagramTypeLabel(entry.type),
      count: entry.count,
      pct: Math.round((entry.count / max) * 100),
    }))
})

const PRODUCT_LABEL: Record<string, string> = {
  platform: '平台',
  diagram: 'Diagram',
  blog: 'Blog',
  main: 'Main',
  intelligence: 'Intel',
  tools: 'Tools',
}

function formatTime(iso: string): string {
  if (iso.length === 0) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('zh-CN', { dateStyle: 'short', timeStyle: 'short' })
}

onMounted(() => void load())
</script>

<template>
  <AdminLayout>
    <template #heading>概览</template>

    <div v-if="loading" class="loading">加载中…</div>
    <p v-else-if="loadError !== null" class="error">{{ loadError }}</p>

    <div v-else class="overview">
      <div class="overview__grid">
        <div class="overview__stat adm-rise-in" :style="{ '--i': 0 }">
          <span class="overview__stat-label">用户</span>
          <span class="overview__stat-value">{{ overview?.users.total }}</span>
          <span class="overview__stat-sub">
            今日 +{{ overview?.users.createdToday }} · 封禁 {{ overview?.users.banned }}
          </span>
        </div>
        <div class="overview__stat adm-rise-in" :style="{ '--i': 1 }">
          <span class="overview__stat-label">项目</span>
          <span class="overview__stat-value">{{ overview?.projects.total }}</span>
          <span class="overview__stat-sub">今日 +{{ overview?.projects.createdToday }}</span>
        </div>
        <div class="overview__stat adm-rise-in" :style="{ '--i': 2 }">
          <span class="overview__stat-label">图表</span>
          <span class="overview__stat-value">{{ overview?.diagrams.total }}</span>
          <span class="overview__stat-sub">今日 +{{ overview?.diagrams.createdToday }}</span>
        </div>
        <div class="overview__stat adm-rise-in" :style="{ '--i': 3 }">
          <span class="overview__stat-label">活跃会话</span>
          <span class="overview__stat-value">{{ overview?.sessions.active }}</span>
          <span class="overview__stat-sub">当前有效登录</span>
        </div>
      </div>

      <div class="overview__deck">
        <!-- 图表类型分布（真实数据，纯 CSS 条形） -->
        <section class="overview__panel adm-rise-in" :style="{ '--i': 4 }">
          <p class="overview__panel-label">图表类型分布</p>
          <ul v-if="typeRows.length > 0" class="overview__bars">
            <li v-for="row in typeRows" :key="row.type" class="overview__bar-row">
              <span class="overview__bar-name">{{ row.label }}</span>
              <span class="overview__bar-track" aria-hidden="true">
                <span class="overview__bar-fill" :style="{ width: `${row.pct}%` }" />
              </span>
              <span class="overview__bar-num">{{ row.count }}</span>
            </li>
          </ul>
          <p v-else class="overview__empty">暂无图表数据</p>
        </section>

        <!-- 最近操作（真实审计日志） -->
        <section class="overview__panel adm-rise-in" :style="{ '--i': 5 }">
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
  border: 1px solid #fecdca;
  background-color: #fef3f2;
  color: #b42318;
  border-radius: var(--ds-radius-sm);
  font-size: 13px;
}

.overview__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 14px;
  margin-bottom: 18px;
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
  flex-direction: column;
  gap: 4px;
  transition:
    border-color 0.16s var(--adm-ease-out, ease),
    box-shadow 0.16s var(--adm-ease-out, ease),
    transform 0.16s var(--adm-ease-spring, ease);
}

.overview__stat:hover {
  border-color: rgb(36 86 230 / 35%);
  box-shadow: var(--adm-shadow-card-hover, var(--ds-shadow-md));
  transform: translateY(-2px);
}

.overview__stat::after {
  content: '';
  position: absolute;
  top: -34px;
  left: -34px;
  width: 84px;
  height: 84px;
  border-radius: 50%;
  background: radial-gradient(circle, rgb(36 86 230 / 8%), transparent 70%);
  pointer-events: none;
}

.overview__stat-label {
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--ds-color-text-muted);
}

.overview__stat-value {
  font-size: 28px;
  font-weight: 750;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  background: linear-gradient(120deg, var(--ds-color-text) 30%, #2456e6 90%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.overview__stat-sub {
  font-size: 12px;
  color: var(--ds-color-teal);
}

/* 下排双面板 */
.overview__deck {
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  gap: 14px;
}

@media (max-width: 1023px) {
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
}

.overview__panel-label {
  margin: 0 0 12px;
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ds-color-text-muted);
}

.overview__bars {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 10px;
}

.overview__bar-row {
  display: grid;
  grid-template-columns: 92px 1fr 36px;
  align-items: center;
  gap: 12px;
  font-size: 12.5px;
}

.overview__bar-name {
  color: var(--ds-color-text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.overview__bar-track {
  height: 9px;
  border-radius: 999px;
  background-color: var(--ds-color-canvas);
  overflow: hidden;
}

.overview__bar-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #4d7cff, #7c5cff);
  transition: width 0.5s var(--adm-ease-out, ease);
}

.overview__bar-num {
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--ds-color-text-muted);
}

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
  padding: 9px 2px;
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
  border: 1px solid rgb(36 86 230 / 25%);
  border-radius: 6px;
  padding: 2px 6px;
  background: rgb(36 86 230 / 5%);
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
</style>
