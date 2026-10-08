<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { ApiClientError } from '@digitalscopelab/api-client'

import AdminLayout from '@/layouts/AdminLayout.vue'
import BarList from '@/components/charts/BarList.vue'
import TrendBars from '@/components/charts/TrendBars.vue'
import { getToolsAnalytics, toolLabel, type ToolsAnalyticsOverview } from '@/api/tools'

/**
 * Tools 运营总览（Round-2 §11/§15）：估算日活访客 / PV / 404 / Top 工具。
 * 本地美化轮：迷你柱与 Top 榜接入共享图表组件（主题感知、深浅两套可用）。
 * 数据源诚实标记：LOCAL_SAMPLE=本地样例日志聚合，非线上数据；
 * 隐私契约见 ADMIN_DATA_VISIBILITY_CONTRACT.md（无输入内容、无第三方分析）。
 */

const overview = ref<ToolsAnalyticsOverview | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null
  try {
    overview.value = await getToolsAnalytics()
  } catch (thrown) {
    loadError.value = thrown instanceof ApiClientError ? thrown.message : 'Tools 分析加载失败'
  } finally {
    loading.value = false
  }
}

const isLocalSample = computed(() => overview.value?.dataSource === 'LOCAL_SAMPLE')

/** 30 天迷你柱（TrendBars 消费：末位高亮） */
const trendPoints = computed(() =>
  (overview.value?.trend30d ?? []).map((day) => ({
    label: day.date.slice(8) === '01' ? day.date.slice(5) : '',
    value: day.pageViews,
  })),
)

/** Top 工具榜（BarList 消费） */
const topTools = computed(() =>
  (overview.value?.topTools ?? []).map((tool) => ({
    label: toolLabel(tool.toolSlug, overview.value?.manifest),
    value: tool.pageViews,
  })),
)

onMounted(() => void load())
</script>

<template>
  <AdminLayout>
    <template #heading>Tools 总览</template>

    <div class="ta">
      <p v-if="loadError !== null" class="ta__error" role="alert">{{ loadError }}</p>
      <div v-if="loading" class="ta__empty">加载中…</div>

      <template v-else-if="overview !== null">
        <div class="ta__banner" :class="{ 'ta__banner--sample': isLocalSample }">
          <template v-if="isLocalSample">
            本地样例数据（LOCAL SAMPLE）——由确定性样例访问日志聚合，非线上真实数据。 接入部署侧
            Nginx 真实日志须写入独立统计库，不能靠修改配置把样例变为 LIVE。
          </template>
          <template v-else-if="overview.dataSource === 'LIVE'"
            >数据源：部署侧访问日志（LIVE）。</template
          >
          <template v-else>数据来源未核验或尚无数据（UNKNOWN）。</template>
        </div>

        <!-- 紧凑统计条（美化轮：四张同构卡 → 一行指标） -->
        <div class="ta__strip">
          <span class="ta__strip-item">
            <b>{{ overview.today?.estimatedVisitors ?? '—' }}</b> 今日分组访客估算
            <small>{{ overview.today?.date ?? '无数据' }}</small>
          </span>
          <span class="ta__strip-sep" aria-hidden="true" />
          <span class="ta__strip-item">
            <b>{{ overview.yesterday?.estimatedVisitors ?? '—' }}</b> 昨日分组访客估算
            <small>{{ overview.yesterday?.date ?? '无数据' }}</small>
          </span>
          <span class="ta__strip-sep" aria-hidden="true" />
          <span class="ta__strip-item">
            <b>{{ overview.today?.pageViews ?? '—' }}</b> 今日 PV
            <small>含首页与工具页</small>
          </span>
          <span class="ta__strip-sep" aria-hidden="true" />
          <span class="ta__strip-item">
            <b>{{ overview.notFound30d }}</b> 30 天 404
            <small>未匹配页面访问</small>
          </span>
        </div>

        <section class="ta__section">
          <p class="ta__label">top tools · 30d</p>
          <BarList v-if="topTools.length > 0" :data="topTools" unit="PV" />
          <p v-else class="ta__empty">暂无工具访问数据</p>
        </section>

        <section class="ta__section">
          <p class="ta__label">page views · 30d</p>
          <TrendBars v-if="trendPoints.length > 0" :points="trendPoints" :height="110" />
          <p v-else class="ta__empty">暂无趋势数据</p>
        </section>

        <section class="ta__section ta__method">
          <p class="ta__label">methodology · 口径</p>
          <p class="ta__method-text">{{ overview.methodology }}</p>
          <p class="ta__method-note">
            最近成功导入：{{ overview.lastIngestAt ?? '尚无记录' }} ·
            {{
              overview.freshness === 'FRESH'
                ? '数据及时'
                : overview.freshness === 'STALE'
                  ? '数据陈旧，请检查导入任务'
                  : '新鲜度未知'
            }}
          </p>
          <p class="ta__method-note">
            覆盖区间：{{ overview.coverage.firstDate ?? '—' }} ~
            {{ overview.coverage.lastDate ?? '—' }} · UTC 日口径 · 注册工具
            {{ overview.toolsRegistered ?? '未知' }} ·
            隐私承诺：工具输入内容永不上传，本页不含任何用户输入数据。
          </p>
        </section>
      </template>
      <p v-else class="ta__empty">无数据</p>
    </div>
  </AdminLayout>
</template>

<style scoped>
.ta {
  display: grid;
  gap: 18px;
  font-size: 14px;
}

.ta__banner {
  padding: 9px 12px;
  border-radius: 8px;
  border: 1px solid var(--ds-color-line);
  background: var(--ds-color-surface);
  font-size: 12.5px;
  color: var(--ds-color-text-secondary);
}

.ta__banner--sample {
  border-color: color-mix(in srgb, var(--adm-status-warn) 45%, transparent);
  background: var(--adm-status-warn-bg);
  color: var(--adm-status-warn);
}

/* 紧凑统计条（美化轮：替代四张同构卡片） */
.ta__strip {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 13px 18px;
  border: 1px solid var(--ds-color-line);
  border-radius: 10px;
  background: var(--ds-color-surface);
  flex-wrap: wrap;
}

.ta__strip-item {
  display: grid;
  gap: 1px;
  font-size: 12px;
  color: var(--ds-color-text-muted);
}

.ta__strip-item b {
  font-size: 19px;
  font-weight: 750;
  letter-spacing: -0.01em;
  color: var(--ds-color-text);
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}

.ta__strip-item small {
  font-size: 11px;
}

.ta__strip-sep {
  width: 1px;
  height: 30px;
  background: var(--ds-color-line);
}

.ta__section {
  border: 1px solid var(--ds-color-line);
  border-radius: 10px;
  background: var(--ds-color-surface);
  padding: 14px 16px;
}

.ta__label {
  margin: 0 0 12px;
  font-size: 11px;
  font-weight: 550;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--ds-color-text-muted);
}

.ta__method-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--ds-color-text-secondary);
}

.ta__method-note {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--ds-color-text-muted);
}

.ta__empty {
  margin: 0;
  font-size: 13px;
  color: var(--ds-color-text-muted);
}

.ta__error {
  margin: 0;
  padding: 10px 12px;
  border: 1px solid #f0b1b1;
  border-radius: 8px;
  background: #fef3f2;
  color: #b42318;
  font-size: 13px;
}
</style>
