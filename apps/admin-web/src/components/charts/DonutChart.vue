<script setup lang="ts">
import { computed } from 'vue'

import { buildDonutSegments, type ChartDatum } from './chart-utils'

/**
 * 环形分布图（纯 SVG stroke-dash 技法，主题令牌取色，无图表库依赖）。
 * 空数据渲染空心轨+空态文案；分段 ≤ maxSegments，尾部归并"其他"。
 */
const props = withDefaults(
  defineProps<{
    data: readonly ChartDatum[]
    caption?: string
    maxSegments?: number
    otherLabel?: string
  }>(),
  { caption: '', maxSegments: 6, otherLabel: '其他' },
)

const built = computed(() =>
  buildDonutSegments(props.data, {
    maxSegments: props.maxSegments,
    otherLabel: props.otherLabel,
  }),
)

const total = computed(() => built.value.total)

function formatShare(share: number): string {
  return `${Math.round(share * 100)}%`
}
</script>

<template>
  <div class="donut">
    <div class="donut__viz" role="img" :aria-label="caption">
      <svg viewBox="0 0 100 100" class="donut__svg">
        <circle cx="50" cy="50" r="42" fill="none" stroke="var(--adm-track)" stroke-width="10" />
        <circle
          v-for="segment in built.segments"
          :key="segment.label"
          cx="50"
          cy="50"
          r="42"
          fill="none"
          :stroke="segment.color"
          stroke-width="10"
          :stroke-dasharray="segment.dashArray"
          :stroke-dashoffset="segment.dashOffset"
          class="donut__arc"
        >
          <title>
            {{ segment.label }} · {{ segment.value }}（{{ formatShare(segment.share) }}）
          </title>
        </circle>
      </svg>
      <div class="donut__center">
        <span class="donut__total">{{ total }}</span>
        <span v-if="caption !== ''" class="donut__caption">{{ caption }}</span>
      </div>
    </div>

    <ul v-if="built.segments.length > 0" class="donut__legend">
      <li v-for="segment in built.segments" :key="segment.label" class="donut__legend-row">
        <span class="donut__dot" :style="{ background: segment.color }" aria-hidden="true" />
        <span class="donut__legend-label">{{ segment.label }}</span>
        <span class="donut__legend-value">{{ segment.value }}</span>
        <span class="donut__legend-share">{{ formatShare(segment.share) }}</span>
      </li>
    </ul>
    <p v-else class="donut__empty">暂无数据</p>
  </div>
</template>

<style scoped>
.donut {
  display: flex;
  align-items: center;
  gap: 20px;
  min-width: 0;
}

.donut__viz {
  position: relative;
  flex: none;
  width: 148px;
  height: 148px;
}

.donut__svg {
  width: 100%;
  height: 100%;
  transform: rotate(0deg);
}

.donut__arc {
  transition: stroke-dasharray 0.6s var(--adm-ease-out, ease);
}

.donut__center {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 2px;
  text-align: center;
}

.donut__total {
  font-size: 26px;
  font-weight: 750;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}

.donut__caption {
  font-size: 11px;
  color: var(--ds-color-text-muted);
  max-width: 90px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.donut__legend {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 7px;
  flex: 1;
  min-width: 0;
}

.donut__legend-row {
  display: grid;
  grid-template-columns: auto 1fr auto auto;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
}

.donut__dot {
  width: 9px;
  height: 9px;
  border-radius: 3px;
  flex: none;
}

.donut__legend-label {
  color: var(--ds-color-text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.donut__legend-value {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

.donut__legend-share {
  font-variant-numeric: tabular-nums;
  color: var(--ds-color-text-muted);
  width: 38px;
  text-align: right;
}

.donut__empty {
  margin: 0;
  font-size: 12.5px;
  color: var(--ds-color-text-muted);
}

@media (max-width: 560px) {
  .donut {
    flex-direction: column;
  }
}
</style>
