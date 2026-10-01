<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'

import type { RichActionId, RichActionPayload } from '../authoring/rich-actions'
import {
  DS_BG_PALETTE,
  DS_COLOR_PALETTE,
  RICH_TOOLBAR_LABEL,
  RICH_TOOLBAR_LAYOUT,
  RICH_TOOLBAR_TITLE,
} from '../authoring/rich-actions'
import type { RichSelectionState } from '../authoring/rich-selection'

/**
 * Rich 工具栏（与 MarkdownToolbar 同位置的富文本动作条）：
 * 只负责发动作 id（+ 调色板 payload），命令链执行在 RichTextEditor 内完成。
 */

defineProps<{ active: RichSelectionState | null }>()
const emit = defineEmits<{ action: [id: RichActionId, payload?: RichActionPayload] }>()

const palette = ref<null | 'color' | 'bg'>(null)
const fontMenu = ref<null | 'family' | 'size'>(null)

const FONT_FAMILIES = [
  { label: '默认', value: '' },
  { label: '宋体', value: 'serif' },
  { label: '黑体', value: 'sans-serif' },
  { label: '楷体', value: 'KaiTi, STKaiti, serif' },
  { label: '仿宋', value: 'FangSong, STFangsong, serif' },
  { label: '等宽', value: 'ui-monospace, Consolas, monospace' },
]

const FONT_SIZES = ['12px', '14px', '16px', '18px', '20px', '24px', '28px', '32px', '48px']

function toggleFontMenu(kind: 'family' | 'size'): void {
  fontMenu.value = fontMenu.value === kind ? null : kind
  palette.value = null
}

function pickFontFamily(value: string): void {
  emit('action', 'set-font-family', value.length > 0 ? { value } : undefined)
  fontMenu.value = null
}

function pickFontSize(value: string): void {
  emit('action', 'set-font-size', { value })
  fontMenu.value = null
}
const paletteEl = ref<HTMLElement | null>(null)

function togglePalette(kind: 'color' | 'bg'): void {
  palette.value = palette.value === kind ? null : kind
}

function pick(value: string): void {
  if (palette.value === 'color') emit('action', 'set-color', { value })
  else if (palette.value === 'bg') emit('action', 'set-bg', { value })
  palette.value = null
}

function clearPalette(): void {
  if (palette.value === 'color') emit('action', 'set-color')
  else if (palette.value === 'bg') emit('action', 'set-bg')
  palette.value = null
}

function onDocumentClick(event: MouseEvent): void {
  if (palette.value === null) return
  const target = event.target as HTMLElement | null
  if (target !== null && target.closest('.pe-richtoolbar') === null) palette.value = null
}

watch(palette, (open) => {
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
        <!-- 字体族选择器 -->
        <div v-if="action === 'font-family'" class="rt-fontmenu">
          <button
            type="button"
            class="pe-toolbar__btn pe-toolbar__btn--wide"
            :class="{ 'pe-toolbar__btn--active': fontMenu === 'family' }"
            :title="RICH_TOOLBAR_TITLE[action]"
            @click="toggleFontMenu('family')"
          >
            {{ RICH_TOOLBAR_LABEL[action] }}
          </button>
          <Transition name="rt-fontmenu__pop">
            <div v-if="fontMenu === 'family'" class="rt-fontmenu__panel">
              <button
                v-for="font in FONT_FAMILIES"
                :key="font.label"
                type="button"
                class="rt-fontmenu__option"
                :style="font.value.length > 0 ? { fontFamily: font.value } : {}"
                @click="pickFontFamily(font.value)"
              >
                {{ font.label }}
              </button>
            </div>
          </Transition>
        </div>
        <!-- 字号选择器 -->
        <div v-else-if="action === 'font-size'" class="rt-fontmenu">
          <button
            type="button"
            class="pe-toolbar__btn pe-toolbar__btn--wide"
            :class="{ 'pe-toolbar__btn--active': fontMenu === 'size' }"
            :title="RICH_TOOLBAR_TITLE[action]"
            @click="toggleFontMenu('size')"
          >
            {{ RICH_TOOLBAR_LABEL[action] }}
          </button>
          <Transition name="rt-fontmenu__pop">
            <div v-if="fontMenu === 'size'" class="rt-fontmenu__panel rt-fontmenu__panel--size">
              <button
                v-for="size in FONT_SIZES"
                :key="size"
                type="button"
                class="rt-fontmenu__option"
                :style="{ fontSize: size }"
                @click="pickFontSize(size)"
              >
                {{ size.replace('px', '') }}
              </button>
            </div>
          </Transition>
        </div>
        <!-- 表格编辑操作仅在光标位于表格内可用 -->
        <button
          v-else-if="action.startsWith('table-') && action !== 'table-insert'"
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
        :class="{ 'pe-toolbar__btn--active': palette === 'color' }"
        title="文字颜色"
        @click="togglePalette('color')"
      >
        A
      </button>
      <button
        type="button"
        class="pe-toolbar__btn pe-richtoolbar__bg-btn"
        :class="{ 'pe-toolbar__btn--active': palette === 'bg' }"
        title="背景高亮色"
        @click="togglePalette('bg')"
      >
        ▦
      </button>
    </span>

    <div v-if="palette !== null" class="pe-richtoolbar__palette">
      <button
        v-for="color in palette === 'color' ? DS_COLOR_PALETTE : DS_BG_PALETTE"
        :key="color"
        type="button"
        class="rt-swatch rt-swatch--lg"
        :style="{ backgroundColor: color }"
        :title="color"
        @click="pick(color)"
      ></button>
      <button type="button" class="au-mini-btn" @click="clearPalette">清除</button>
    </div>
  </div>
</template>
/* 字体族/字号选择器 */ .rt-fontmenu { position: relative; } .rt-fontmenu__panel { position:
absolute; top: calc(100% + 4px); left: 0; z-index: 200; min-width: 140px; padding: 5px; border: 1px
solid var(--ds-color-line); border-radius: 10px; background: var(--ds-color-surface); box-shadow: 0
8px 24px rgb(15 23 42 / 14%); display: flex; flex-direction: column; gap: 2px; }
.rt-fontmenu__panel--size { min-width: 72px; } .rt-fontmenu__option { display: flex; align-items:
center; padding: 7px 10px; border: none; border-radius: 7px; background: transparent; font-size:
13px; color: var(--ds-color-text-primary); cursor: pointer; text-align: left; transition:
background-color 0.12s ease; } .rt-fontmenu__option:hover { background-color: color-mix(in srgb,
var(--ds-color-primary) 8%, transparent); } .rt-fontmenu__pop-enter-active,
.rt-fontmenu__pop-leave-active { transition: opacity 0.14s ease, transform 0.14s ease; }
.rt-fontmenu__pop-enter-from, .rt-fontmenu__pop-leave-to { opacity: 0; transform: translateY(-4px);
}
