<script setup lang="ts">
import { computed } from 'vue'

/**
 * 纵向趋势柱（时间序列迷你图；title 提示值）。基线 + 渐变柱 + 末位标注；
 * 单柱有色（chart-1），其余静音，视线自然落在最近一天。
 */
const props = defineProps<{
  points: ReadonlyArray<{ label: string; value: number }>
  height?: number
}>()

const heightPx = computed(() => `${props.height ?? 96}px`)

const max = computed(() => Math.max(1, ...props.points.map((point) => point.value)))

const bars = computed(() =>
  props.points.map((point) => ({
    ...point,
    pct: Math.max(3, Math.round((point.value / max.value) * 100)),
    latest: point === props.points[props.points.length - 1],
  })),
)
</script>

<template>
  <div class="trend" role="img" aria-label="趋势图">
    <div
      v-for="bar in bars"
      :key="bar.label"
      class="trend__col"
      :title="`${bar.label} · ${bar.value}`"
    >
      <div class="trend__well">
        <span
          class="trend__bar"
          :class="{ 'trend__bar--latest': bar.latest }"
          :style="{ height: `${Math.max(bar.pct, 3)}%` }"
        />
      </div>
      <span v-if="bar.label !== ''" class="trend__tick">{{ bar.label }}</span>
    </div>
  </div>
</template>

<style scoped>
.trend {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: v-bind(heightPx);
}

.trend__col {
  flex: 1;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-width: 0;
}

.trend__well {
  flex: 1;
  display: flex;
  align-items: flex-end;
  border-bottom: 1px solid var(--adm-track);
  padding-bottom: 1px;
}

.trend__bar {
  display: block;
  width: 100%;
  min-height: 3px;
  border-radius: 3px 3px 0 0;
  background: var(--adm-track);
  transition: height 0.5s var(--adm-ease-out, ease);
}

.trend__bar--latest {
  background: linear-gradient(
    180deg,
    var(--adm-chart-1),
    color-mix(in srgb, var(--adm-chart-1) 45%, transparent)
  );
}

.trend__tick {
  flex: none;
  font-size: 9.5px;
  color: var(--ds-color-text-muted);
  text-align: center;
  margin-top: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
