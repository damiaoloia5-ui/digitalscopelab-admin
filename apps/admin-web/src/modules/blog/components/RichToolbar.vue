<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'

import type { RichActionId, RichActionPayload } from '../authoring/rich-actions'
import {
  DS_BG_PALETTE,
  DS_COLOR_PALETTE,
  RICH_FONT_FAMILIES,
  RICH_FONT_SIZES,
  RICH_TOOLBAR_LABEL,
  RICH_TOOLBAR_LAYOUT,
  RICH_TOOLBAR_TITLE,
} from '../authoring/rich-actions'
import type { RichSelectionState } from '../authoring/rich-selection'

/**
 * Rich 工具栏（与 MarkdownToolbar 同位置的富文本动作条）：
 * 只负责发动作 id（+ 调色板/字体弹层 payload），命令链执行在 RichTextEditor 内完成。
 */

defineProps<{ active: RichSelectionState | null }>()
const emit = defineEmits<{ action: [id: RichActionId, payload?: RichActionPayload] }>()

/** 当前打开的弹层：颜色 / 背景 / 字体族 / 字号（互斥，同时只开一个） */
type PanelKind = 'color' | 'bg' | 'family' | 'size'
const panel = ref<null | PanelKind>(null)
const paletteEl = ref<HTMLElement | null>(null)

function togglePalette(kind: 'color' | 'bg'): void {
  panel.value = panel.value === kind ? null : kind
}

function toggleFontPanel(kind: 'family' | 'size'): void {
  panel.value = panel.value === kind ? null : kind
}

function pick(value: string): void {
  if (panel.value === 'color') emit('action', 'set-color', { value })
  else if (panel.value === 'bg') emit('action', 'set-bg', { value })
  panel.value = null
}

function clearPalette(): void {
  if (panel.value === 'color') emit('action', 'set-color')
  else if (panel.value === 'bg') emit('action', 'set-bg')
  panel.value = null
}

function pickFontFamily(value: string): void {
  emit('action', 'set-font-family', { value })
  panel.value = null
}

function pickFontSize(px: number): void {
  emit('action', 'set-font-size', { value: `${px}px` })
  panel.value = null
}

function clearFont(): void {
  if (panel.value === 'family') emit('action', 'set-font-family')
  else if (panel.value === 'size') emit('action', 'set-font-size')
  panel.value = null
}

function onDocumentClick(event: MouseEvent): void {
  if (panel.value === null) return
  const target = event.target as HTMLElement | null
  if (target !== null && target.closest('.pe-richtoolbar') === null) panel.value = null
}

watch(panel, (open) => {
  if (open !== null) document.addEventListener('click', onDocumentClick)
  else document.removeEventListener('click', onDocumentClick)
})
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick))
</script>

<template>
  <div
    ref="paletteEl"
    class="pe-toolbar pe-richtoolbar"
    role="toolbar"
    aria-label="富文本格式工具栏"
  >
    <span
      v-for="(group, groupIndex) in RICH_TOOLBAR_LAYOUT"
      :key="groupIndex"
      class="pe-toolbar__group"
    >
      <template v-for="action in group" :key="action">
        <!-- 字体族/字号：打开选择弹层，自身不直接执行命令 -->
        <button
          v-if="action === 'font-family'"
          type="button"
          class="pe-toolbar__btn pe-richtoolbar__picker-btn"
          :class="{ 'pe-toolbar__btn--active': panel === 'family' }"
          :aria-expanded="panel === 'family'"
          :title="RICH_TOOLBAR_TITLE[action]"
          @click="toggleFontPanel('family')"
        >
          {{ RICH_TOOLBAR_LABEL[action]
          }}<span class="pe-richtoolbar__caret" aria-hidden="true">▾</span>
        </button>
        <button
          v-else-if="action === 'font-size'"
          type="button"
          class="pe-toolbar__btn pe-richtoolbar__picker-btn"
          :class="{ 'pe-toolbar__btn--active': panel === 'size' }"
          :aria-expanded="panel === 'size'"
          :title="RICH_TOOLBAR_TITLE[action]"
          @click="toggleFontPanel('size')"
        >
          {{ RICH_TOOLBAR_LABEL[action]
          }}<span class="pe-richtoolbar__caret" aria-hidden="true">▾</span>
        </button>
        <!-- 表格编辑操作仅在光标位于表格内可用 -->
        <button
          v-else-if="action !== 'table-insert' && action.startsWith('table-')"
          type="button"
          class="pe-toolbar__btn"
          :class="{ 'pe-toolbar__btn--active': active?.marks[action] === true }"
          :disabled="active === null || !active.inTable"
          :title="RICH_TOOLBAR_TITLE[action]"
          @click="emit('action', action)"
        >
          {{ RICH_TOOLBAR_LABEL[action] }}
        </button>
        <button
          v-else
          type="button"
          class="pe-toolbar__btn"
          :class="{ 'pe-toolbar__btn--active': active?.marks[action] === true }"
          :title="RICH_TOOLBAR_TITLE[action]"
          @click="emit('action', action)"
        >
          {{ RICH_TOOLBAR_LABEL[action] }}
        </button>
      </template>
    </span>

    <span class="pe-toolbar__group pe-richtoolbar__palette-group">
      <button
        type="button"
        class="pe-toolbar__btn pe-richtoolbar__color-btn"
        :class="{ 'pe-toolbar__btn--active': panel === 'color' }"
        title="文字颜色"
        @click="togglePalette('color')"
      >
        A
      </button>
      <button
        type="button"
        class="pe-toolbar__btn pe-richtoolbar__bg-btn"
        :class="{ 'pe-toolbar__btn--active': panel === 'bg' }"
        title="背景高亮色"
        @click="togglePalette('bg')"
      >
        ▦
      </button>
    </span>

    <div v-if="panel === 'color' || panel === 'bg'" class="pe-richtoolbar__palette">
      <button
        v-for="color in panel === 'color' ? DS_COLOR_PALETTE : DS_BG_PALETTE"
        :key="color"
        type="button"
        class="rt-swatch rt-swatch--lg"
        :style="{ backgroundColor: color }"
        :title="color"
        @click="pick(color)"
      ></button>
      <button type="button" class="au-mini-btn" @click="clearPalette">清除</button>
    </div>

    <div
      v-else-if="panel === 'family'"
      class="pe-richtoolbar__panel pe-richtoolbar__panel--family"
      role="menu"
      aria-label="字体选择"
    >
      <button
        v-for="font in RICH_FONT_FAMILIES"
        :key="font.value"
        type="button"
        class="rt-font-option"
        :style="{ fontFamily: font.value }"
        :title="`应用${font.label}`"
        @click="pickFontFamily(font.value)"
      >
        <span class="rt-font-option__name">{{ font.label }}</span>
        <span class="rt-font-option__sample">{{ font.sample }}</span>
      </button>
      <button type="button" class="au-mini-btn rt-font-clear" @click="clearFont">清除字体</button>
    </div>

    <div
      v-else-if="panel === 'size'"
      class="pe-richtoolbar__panel pe-richtoolbar__panel--size"
      role="menu"
      aria-label="字号选择"
    >
      <button
        v-for="size in RICH_FONT_SIZES"
        :key="size"
        type="button"
        class="rt-size-option"
        :title="`${size}px`"
        @click="pickFontSize(size)"
      >
        {{ size }}
      </button>
      <button type="button" class="au-mini-btn rt-font-clear" @click="clearFont">清除字号</button>
    </div>
  </div>
</template>
