<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { ApiClientError } from '@digitalscopelab/api-client'

import AdminLayout from '@/layouts/AdminLayout.vue'
import { getToolsAnalytics, toolLabel, type ToolsAnalyticsOverview } from '@/api/tools'

/**
 * Tools 运营总览（Round-2 §11/§15）：估算日活访客 / PV / 404 / Top 工具。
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

/** 30 天迷你柱状：以最大 PV 为刻度，纯 CSS 呈现（无图表依赖） */
const trendBars = computed(() => {
  const days = overview.value?.trend30d ?? []
  const max = Math.max(1, ...days.map((day) => day.pageViews))
  return days.map((day) => ({
    date: day.date.slice(5),
    height: Math.round((day.pageViews / max) * 100),
    pageViews: day.pageViews,
  }))
})

const maxTopViews = computed(() =>
  Math.max(1, ...(overview.value?.topTools ?? []).map((tool) => tool.pageViews)),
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
            Nginx 日志后自动切换为 LIVE。
          </template>
          <template v-else>数据源：部署侧访问日志（LIVE）。</template>
        </div>

        <div class="ta__cards">
          <div class="ta__card">
            <p class="ta__card-label">今日估算日活访客</p>
            <p class="ta__card-value">{{ overview.today?.estimatedVisitors ?? '—' }}</p>
            <p class="ta__card-sub">{{ overview.today?.date ?? '无数据' }}</p>
          </div>
          <div class="ta__card">
            <p class="ta__card-label">昨日估算日活访客</p>
            <p class="ta__card-value">{{ overview.yesterday?.estimatedVisitors ?? '—' }}</p>
            <p class="ta__card-sub">{{ overview.yesterday?.date ?? '无数据' }}</p>
          </div>
          <div class="ta__card">
            <p class="ta__card-label">今日浏览量（PV）</p>
            <p class="ta__card-value">{{ overview.today?.pageViews ?? '—' }}</p>
            <p class="ta__card-sub">含首页与工具页</p>
          </div>
          <div class="ta__card">
            <p class="ta__card-label">30 天 404</p>
            <p class="ta__card-value">{{ overview.notFound30d }}</p>
            <p class="ta__card-sub">未匹配页面访问</p>
          </div>
        </div>

        <section class="ta__section">
          <p class="ta__label">top tools · 30d</p>
          <ul v-if="overview.topTools.length > 0" class="ta__top">
            <li v-for="tool in overview.topTools" :key="tool.toolSlug" class="ta__top-row">
              <span class="ta__top-name">{{ toolLabel(tool.toolSlug) }}</span>
              <span class="ta__top-bar" aria-hidden="true">
                <span
                  class="ta__top-fill"
                  :style="{ width: `${Math.round((tool.pageViews / maxTopViews) * 100)}%` }"
                />
              </span>
              <span class="ta__top-num">{{ tool.pageViews }} · {{ tool.share }}%</span>
            </li>
          </ul>
          <p v-else class="ta__empty">暂无工具访问数据</p>
        </section>

        <section class="ta__section">
          <p class="ta__label">page views · 30d</p>
          <div
            v-if="trendBars.length > 0"
            class="ta__trend"
            role="img"
            aria-label="30 天浏览量趋势"
          >
            <div
              v-for="bar in trendBars"
              :key="bar.date"
              class="ta__trend-col"
              :title="`${bar.date} · ${bar.pageViews} PV`"
            >
              <span class="ta__trend-bar" :style="{ height: `${Math.max(bar.height, 2)}%` }" />
            </div>
          </div>
          <p v-else class="ta__empty">暂无趋势数据</p>
        </section>

        <section class="ta__section ta__method">
          <p class="ta__label">methodology · 口径</p>
          <p class="ta__method-text">{{ overview.methodology }}</p>
          <p class="ta__method-note">
            覆盖区间：{{ overview.coverage.firstDate ?? '—' }} ~
            {{ overview.coverage.lastDate ?? '—' }} · 注册工具 {{ overview.toolsRegistered }} 个 ·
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
  border-color: #f0c36d;
  background: #fdf6e7;
}

.ta__cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 12px;
}

.ta__card {
  border: 1px solid var(--ds-color-line);
  border-radius: 10px;
  background: var(--ds-color-surface);
  padding: 14px 16px;
}

.ta__card-label {
  margin: 0 0 6px;
  font-size: 12px;
  color: var(--ds-color-text-muted);
}

.ta__card-value {
  margin: 0;
  font-size: 26px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}

.ta__card-sub {
  margin: 4px 0 0;
  font-size: 11.5px;
  color: var(--ds-color-text-muted);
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

.ta__top {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 8px;
}

.ta__top-row {
  display: grid;
  grid-template-columns: 130px 1fr auto;
  align-items: center;
  gap: 12px;
  font-size: 13px;
}

.ta__top-name {
  color: var(--ds-color-text-secondary);
}

.ta__top-bar {
  height: 8px;
  border-radius: 4px;
  background: var(--ds-color-canvas, #f4f6f8);
  overflow: hidden;
}

.ta__top-fill {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: var(--ds-color-primary, #2456e6);
}

.ta__top-num {
  font-variant-numeric: tabular-nums;
  font-size: 12.5px;
  color: var(--ds-color-text-secondary);
}

.ta__trend {
  display: flex;
  align-items: flex-end;
  gap: 3px;
  height: 96px;
}

.ta__trend-col {
  flex: 1;
  display: flex;
  align-items: flex-end;
  height: 100%;
}

.ta__trend-bar {
  display: block;
  width: 100%;
  border-radius: 2px 2px 0 0;
  background: var(--ds-color-primary, #2456e6);
  opacity: 0.75;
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
