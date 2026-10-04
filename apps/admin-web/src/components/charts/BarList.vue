<script setup lang="ts">
import { computed } from 'vue'

import { barWidth, chartColor, type ChartDatum } from './chart-utils'

/**
 * 横条榜（label + 渐变条 + 数值/占比）。排行榜类信息的默认呈现组件；
 * 主题令牌取色，条宽动画过渡，零值仍有 3% 可视占位。
 */
const props = withDefaults(
  defineProps<{
    data: readonly ChartDatum[]
    unit?: string
    showShare?: boolean
  }>(),
  { unit: '', showShare: true },
)

const max = computed(() => Math.max(1, ...props.data.map((item) => item.value)))

const rows = computed(() =>
  props.data.map((item, index) => ({
    ...item,
    width: barWidth(item.value, max.value),
    color: chartColor(index),
    share: item.value / max.value,
  })),
)

function formatValue(value: number): string {
  return value >= 10000 ? `${(value / 1000).toFixed(1)}k` : String(value)
}
</script>

<template>
  <ul class="barlist">
    <li v-for="row in rows" :key="row.label" class="barlist__row">
      <span class="barlist__label" :title="row.label">{{ row.label }}</span>
      <span class="barlist__track" aria-hidden="true">
        <span
          class="barlist__fill"
          :style="{
            width: `${row.width}%`,
            background: `linear-gradient(90deg, ${row.color}, color-mix(in srgb, ${row.color} 55%, var(--adm-accent-2, #7c5cff)))`,
          }"
        />
      </span>
      <span class="barlist__value">
        {{ formatValue(row.value) }}<small v-if="unit !== ''">{{ unit }}</small>
        <em v-if="showShare" class="barlist__share">{{ Math.round(row.share * 100) }}%</em>
      </span>
    </li>
  </ul>
  <p v-if="rows.length === 0" class="barlist__empty">暂无数据</p>
</template>

<style scoped>
.barlist {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 10px;
}

.barlist__row {
  display: grid;
  grid-template-columns: minmax(64px, 120px) 1fr auto;
  align-items: center;
  gap: 12px;
  font-size: 12.5px;
}

.barlist__label {
  color: var(--ds-color-text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.barlist__track {
  height: 10px;
  border-radius: 999px;
  background: var(--adm-track);
  overflow: hidden;
}

.barlist__fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  transition: width 0.55s var(--adm-ease-out, ease);
}

.barlist__value {
  display: inline-flex;
  align-items: baseline;
  gap: 5px;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  white-space: nowrap;
}

.barlist__value small {
  font-size: 10.5px;
  font-weight: 500;
  color: var(--ds-color-text-muted);
}

.barlist__share {
  font-style: normal;
  font-size: 11px;
  font-weight: 500;
  color: var(--ds-color-text-muted);
  min-width: 32px;
  text-align: right;
}

.barlist__empty {
  margin: 0;
  font-size: 12.5px;
  color: var(--ds-color-text-muted);
}
</style>
