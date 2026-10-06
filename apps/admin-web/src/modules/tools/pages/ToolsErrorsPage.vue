<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { api } from '@/api'
import AdminLayout from '@/layouts/AdminLayout.vue'

/**
 * W1.1 Phase 1 / C12：Tools 错误统计视图（404/5xx 按 30 天聚合）。
 * 数据来自既有 getToolsUsage 端点（notFoundCount + serverErrorCount 字段，
 * C14 新增 5xx 列后可用）；纯只读运营面。
 */

interface UsageRow {
  toolSlug: string
  pageViews: number
  estimatedVisitors: number
  notFoundCount: number
  serverErrorCount: number
}

const loading = ref(true)
const loadError = ref<string | null>(null)
const dataSource = ref('')
const rows = ref<UsageRow[]>([])

const SLUG_LABELS: Record<string, string> = {
  home: '首页',
  json: 'JSON 格式化',
  jwt: 'JWT 解码',
  base64: 'Base64',
  uuid: 'UUID',
  regex: '正则',
  markdown: 'Markdown',
  timestamp: '时间戳',
  cron: 'Cron',
  yaml: 'YAML↔JSON',
  url: 'URL 编解码',
  hash: '文本散列',
  other: '其他页面',
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null
  try {
    const response = await api.get<{ dataSource: string; rows: UsageRow[] }>(
      '/api/v1/admin/tools/usage?days=30',
    )
    dataSource.value = response.dataSource
    rows.value = response.rows
  } catch (thrown) {
    loadError.value = thrown instanceof Error ? thrown.message : '加载失败'
  } finally {
    loading.value = false
  }
}

const errorRows = computed(() =>
  rows.value
    .filter((row) => row.notFoundCount > 0 || row.serverErrorCount > 0)
    .sort((a, b) => b.notFoundCount + b.serverErrorCount - (a.notFoundCount + a.serverErrorCount)),
)

const total404 = computed(() => rows.value.reduce((sum, row) => sum + row.notFoundCount, 0))
const total5xx = computed(() => rows.value.reduce((sum, row) => sum + row.serverErrorCount, 0))

function label(slug: string): string {
  return SLUG_LABELS[slug] ?? slug
}

onMounted(() => void load())
</script>

<template>
  <AdminLayout>
    <template #heading>Tools 错误统计</template>

    <div v-if="loading" class="loading">加载中…</div>
    <p v-else-if="loadError !== null" class="error">{{ loadError }}</p>

    <div v-else class="terr">
      <div class="terr__banner" :data-source="dataSource">
        <template v-if="dataSource === 'LOCAL_SAMPLE'">
          本地样例数据（LOCAL SAMPLE）——由确定性样例访问日志聚合，非线上真实数据。 接入部署侧 Nginx
          日志后自动切换为 LIVE。
        </template>
        <template v-else>数据源：LIVE（部署侧真实访问日志聚合）</template>
      </div>

      <div class="terr__summary">
        <div class="terr__metric">
          <span class="terr__metric-value">{{ total404 }}</span>
          <span class="terr__metric-label">404 总数（30 天）</span>
        </div>
        <div class="terr__metric" :class="{ 'terr__metric--alert': total5xx > 0 }">
          <span class="terr__metric-value">{{ total5xx }}</span>
          <span class="terr__metric-label">5xx 总数（30 天）</span>
        </div>
      </div>

      <div v-if="errorRows.length === 0" class="terr__empty">
        近 30 天无 404/5xx 错误记录——或尚无 LIVE 数据。
      </div>

      <table v-else class="terr__table">
        <thead>
          <tr>
            <th>工具</th>
            <th class="num">404</th>
            <th class="num">5xx</th>
            <th class="num">PV</th>
            <th class="num">UV</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in errorRows" :key="row.toolSlug">
            <td>{{ label(row.toolSlug) }}</td>
            <td class="num">{{ row.notFoundCount }}</td>
            <td class="num" :class="{ 'terr__cell-alert': row.serverErrorCount > 0 }">
              {{ row.serverErrorCount }}
            </td>
            <td class="num">{{ row.pageViews }}</td>
            <td class="num">{{ row.estimatedVisitors }}</td>
          </tr>
        </tbody>
      </table>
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

.terr {
  display: grid;
  gap: 14px;
}

.terr__banner {
  padding: 8px 12px;
  border-radius: var(--ds-radius-sm);
  font-size: 12.5px;
  background: var(--ds-color-canvas);
  border: 1px solid var(--ds-color-line);
  color: var(--ds-color-text-muted);
}

.terr__banner[data-source='LIVE'] {
  border-color: color-mix(in srgb, var(--adm-status-online, #22c55e) 40%, var(--ds-color-line));
  color: var(--ds-color-text-secondary);
}

.terr__summary {
  display: flex;
  gap: 14px;
}

.terr__metric {
  flex: 1;
  display: grid;
  gap: 2px;
  padding: 14px;
  border: 1px solid var(--ds-color-line);
  border-radius: var(--ds-radius-sm);
  text-align: center;
  background: var(--ds-color-surface);
}

.terr__metric--alert {
  border-color: var(--adm-status-danger);
}

.terr__metric-value {
  font-size: 24px;
  font-weight: 700;
  color: var(--ds-color-text);
}

.terr__metric--alert .terr__metric-value {
  color: var(--adm-status-danger);
}

.terr__metric-label {
  font-size: 12px;
  color: var(--ds-color-text-muted);
}

.terr__empty {
  padding: 40px;
  text-align: center;
  color: var(--ds-color-text-muted);
  border: 1px dashed var(--ds-color-line);
  border-radius: var(--ds-radius-sm);
}

.terr__table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.terr__table th,
.terr__table td {
  padding: 8px 12px;
  border-bottom: 1px solid var(--ds-color-line);
  text-align: left;
}

.terr__table th {
  font-weight: 600;
  color: var(--ds-color-text-muted);
  font-size: 12px;
}

.terr__table .num {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.terr__cell-alert {
  color: var(--adm-status-danger);
  font-weight: 600;
}
</style>
