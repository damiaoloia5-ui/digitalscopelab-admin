<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { ApiClientError } from '@digitalscopelab/api-client'

import AdminLayout from '@/layouts/AdminLayout.vue'
import { getToolsUsage, toolLabel, type ToolsUsageReport } from '@/api/tools'

/**
 * Tools 工具用量（Round-2 §15/§33）：按工具的 PV / 估算访客 / 404 / 设备粗分。
 * 宽表在内容容器内横向滚动（§7），页面级不出横向滚动条。
 */

const report = ref<ToolsUsageReport | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null
  try {
    report.value = await getToolsUsage(30)
  } catch (thrown) {
    loadError.value = thrown instanceof ApiClientError ? thrown.message : '工具用量加载失败'
  } finally {
    loading.value = false
  }
}

onMounted(() => void load())
</script>

<template>
  <AdminLayout>
    <template #heading>Tools 工具用量</template>

    <div class="tu">
      <p v-if="loadError !== null" class="tu__error" role="alert">{{ loadError }}</p>
      <div v-if="loading" class="tu__empty">加载中…</div>

      <template v-else-if="report !== null">
        <p v-if="report.dataSource === 'LOCAL_SAMPLE'" class="tu__sample">
          本地样例数据（LOCAL SAMPLE）——非线上真实数据。
        </p>
        <p v-else-if="report.dataSource !== 'LIVE'" class="tu__sample">
          数据来源未核验或尚无数据（UNKNOWN）。
        </p>

        <table v-if="report.rows.length > 0" class="tu__table">
          <thead>
            <tr>
              <th>工具</th>
              <th>浏览量（30d）</th>
              <th>估算访客（30d 累加）</th>
              <th>404</th>
              <th>移动端 PV</th>
              <th>桌面端 PV</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in report.rows" :key="row.toolSlug">
              <td class="tu__name">{{ toolLabel(row.toolSlug, report.manifest) }}</td>
              <td class="tu__num">{{ row.pageViews }}</td>
              <td class="tu__num">{{ row.estimatedVisitors }}</td>
              <td class="tu__num">{{ row.notFoundCount }}</td>
              <td class="tu__num">{{ row.deviceSplit.mobile }}</td>
              <td class="tu__num">{{ row.deviceSplit.desktop }}</td>
            </tr>
          </tbody>
        </table>
        <p v-else class="tu__empty">暂无用量数据（先在部署侧聚合访问日志）</p>
      </template>
    </div>
  </AdminLayout>
</template>

<style scoped>
.tu {
  display: grid;
  gap: 14px;
  font-size: 14px;
}

.tu__sample {
  margin: 0;
  padding: 8px 12px;
  border: 1px solid #f0c36d;
  border-radius: 8px;
  background: #fdf6e7;
  font-size: 12.5px;
  color: #7a5a12;
}

.tu__table {
  width: 100%;
  border-collapse: collapse;
  background: var(--ds-color-surface);
  border: 1px solid var(--ds-color-line);
  border-radius: var(--ds-radius-lg);
  overflow: hidden;
  font-size: 13px;
}

.tu__table th {
  text-align: left;
  font-weight: 600;
  font-size: 12px;
  color: var(--ds-color-text-muted);
  padding: 10px 14px;
  background: var(--ds-color-canvas);
  border-bottom: 1px solid var(--ds-color-line);
  white-space: nowrap;
}

.tu__table td {
  padding: 10px 14px;
  border-bottom: 1px solid var(--ds-color-line);
  white-space: nowrap;
}

.tu__table tr:last-child td {
  border-bottom: none;
}

.tu__name {
  font-weight: 550;
}

.tu__num {
  font-variant-numeric: tabular-nums;
}

.tu__empty {
  margin: 0;
  font-size: 13px;
  color: var(--ds-color-text-muted);
}

.tu__error {
  margin: 0;
  padding: 10px 12px;
  border: 1px solid #f0b1b1;
  border-radius: 8px;
  background: #fef3f2;
  color: #b42318;
  font-size: 13px;
}
</style>
