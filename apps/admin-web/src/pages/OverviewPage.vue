<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import { ApiClientError } from '@digitalscopelab/api-client'
import type { AdminOverviewData } from '@digitalscopelab/types'

import { getOverview } from '@/api/platform'
import AdminLayout from '@/layouts/AdminLayout.vue'
import { diagramTypeLabel } from '@/modules/diagram/labels'

/** 生态总览：用户/项目/图表/会话计数（系统状态在 /system/monitoring） */

const router = useRouter()

const overview = ref<AdminOverviewData | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null
  try {
    overview.value = await getOverview()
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
          <span
            v-if="(overview?.diagrams.byType ?? []).length > 0"
            class="overview__stat-sub overview__stat-types"
          >
            <span v-for="entry in overview?.diagrams.byType" :key="entry.type">
              {{ diagramTypeLabel(entry.type) }} {{ entry.count }}
            </span>
          </span>
        </div>
        <div class="overview__stat adm-rise-in" :style="{ '--i': 3 }">
          <span class="overview__stat-label">活跃会话</span>
          <span class="overview__stat-value">{{ overview?.sessions.active }}</span>
          <span class="overview__stat-sub">当前有效登录</span>
        </div>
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
  margin-bottom: 22px;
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

/* 卡片左上品牌色角光（呼应生态渐变） */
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
</style>
