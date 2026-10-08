<script setup lang="ts">
import { publicConfig } from '@/config'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { APP_VERSION } from '@digitalscopelab/config'
import { DsLogo, DsTag } from '@digitalscopelab/ui'

import CommandPalette from '@/components/CommandPalette.vue'
import AdminRail from '@/components/AdminRail.vue'
import { provideCommandPalette } from '@/composables/command-palette'
import { useBusiness } from '@/composables/use-business'
import { useAdminUserStore } from '@/stores/admin-user'
import { buildNavGroups } from '@/registry/navigation'
import { products } from '@/registry/products'
import { detectPreferredTheme, toggleTheme, type AdminTheme } from '@/composables/use-theme'

const viteMode = import.meta.env.MODE

const route = useRoute()
const router = useRouter()
const adminStore = useAdminUserStore()

/**
 * 业务切换（Round-2 §3–§7）：侧边栏只渲染当前业务分组；
 * URL 权威驱动业务上下文；切换器选择 → 持久化 + 落地路由。
 */
const { currentBusiness, selectBusiness } = useBusiness()
const navGroups = computed(() => buildNavGroups(currentBusiness.value))

/** 下拉菜单选项数据（含 platform，本轮重设计：自定义弹出列表） */
const bizMenuItems = computed(() => [
  { id: 'platform' as const, nameZh: '平台管理', tagline: '用户 · 审计 · 监控 · 设置' },
  ...[...products]
    .sort((a, b) => a.order - b.order)
    .map((product) => ({
      id: product.id,
      nameZh: product.nameZh,
      tagline: product.tagline,
    })),
])
const bizMenuOpen = ref(false)
const bizMenuRoot = ref<HTMLElement | null>(null)
const loggingOut = ref(false)

function onBizMenuOutsideClick(event: MouseEvent): void {
  if (
    bizMenuOpen.value &&
    bizMenuRoot.value !== null &&
    !bizMenuRoot.value.contains(event.target as Node)
  ) {
    bizMenuOpen.value = false
  }
}

/** 弹层打开时 Escape 关闭——window 级监听（焦点不必在触发器上也能关） */
function onBizMenuKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') bizMenuOpen.value = false
}

function handleBizSelect(id: string): void {
  bizMenuOpen.value = false
  if (id !== currentBusiness.value) selectBusiness(id as Parameters<typeof selectBusiness>[0])
}

watch(bizMenuOpen, (open) => {
  if (open) window.addEventListener('keydown', onBizMenuKeydown)
  else window.removeEventListener('keydown', onBizMenuKeydown)
})

onMounted(() => {
  currentTheme.value = detectPreferredTheme()
  document.addEventListener('click', onBizMenuOutsideClick)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onBizMenuOutsideClick)
  window.removeEventListener('keydown', onBizMenuKeydown)
})

/** 深浅主题切换 */
const currentTheme = ref<AdminTheme>('dark')
function handleThemeToggle(): void {
  currentTheme.value = toggleTheme()
}

/** 当前业务中文名 */
const currentBusinessNameZh = computed(() => {
  const item = bizMenuItems.value.find((entry) => entry.id === currentBusiness.value)
  return item?.nameZh ?? '平台管理'
})

/** 当前业务的一句话定位（查验 #1：选中态展示） */
const currentBusinessTagline = computed(() => {
  const item = bizMenuItems.value.find((entry) => entry.id === currentBusiness.value)
  return item?.tagline ?? ''
})

/** Command Palette 宿主（Blog Authoring v1 Phase J）：见原注释 */
const palette = provideCommandPalette()

/** 全屏变体（Blog 写作编辑器等）：route.meta.hideShell = true 时隐藏壳层 */
const hideShell = computed(() => route.meta.hideShell === true)

/* ---------------- 移动端抽屉（§7：真移动壳，非侧栏横压） ---------------- */

const drawerOpen = ref(false)
const drawerPanel = ref<HTMLElement | null>(null)

function openDrawer(): void {
  drawerOpen.value = true
  document.body.classList.add('admin-drawer-open')
  void nextTick(() => drawerPanel.value?.focus())
}

function closeDrawer(): void {
  if (!drawerOpen.value) return
  drawerOpen.value = false
  document.body.classList.remove('admin-drawer-open')
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') closeDrawer()
}

watch(drawerOpen, (open) => {
  if (open) window.addEventListener('keydown', onKeydown)
  else window.removeEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  document.body.classList.remove('admin-drawer-open')
})

/** 抽屉内点导航项后收起 */
function onDrawerNavigate(): void {
  closeDrawer()
}

async function handleLogout(): Promise<void> {
  if (loggingOut.value) return
  loggingOut.value = true
  closeDrawer()
  try {
    await adminStore.logout()
  } finally {
    loggingOut.value = false
    // W1.1/C10：无论服务端结果如何都回登录页（store 已吞错并清理本地态）
    void router.replace('/login')
  }
}
</script>

<template>
  <slot v-if="hideShell" />
  <div v-else class="admin">
    <!-- 视觉层：内容区蓝图网格 + 品牌环境光（纯装饰，随主题） -->
    <div class="admin__stage" aria-hidden="true" />
    <aside class="admin__sidebar">
      <div class="admin__brand">
        <DsLogo :show-text="false" :size="24" inverted />
        <span class="admin__brand-name">DigitalScope</span>
        <span class="admin__brand-suffix">Admin</span>
      </div>

      <!-- 业务切换（查验 #1+本轮：自定义下拉替代原生 select，精致高级） -->
      <div ref="bizMenuRoot" class="bizmenu">
        <button
          type="button"
          class="bizmenu__trigger"
          :aria-expanded="bizMenuOpen"
          aria-haspopup="listbox"
          @click="bizMenuOpen = !bizMenuOpen"
        >
          <span class="bizmenu__glyph" aria-hidden="true">{{
            currentBusinessNameZh.charAt(0)
          }}</span>
          <span class="bizmenu__label">{{ currentBusinessNameZh }}</span>
          <svg
            class="bizmenu__chevron"
            :class="{ 'bizmenu__chevron--open': bizMenuOpen }"
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M4 6l4 4 4-4"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
        <!-- duration 显式声明：卸载不依赖 transitionend（无焦点/节流视图下事件不派发） -->
        <Transition name="bizmenu__pop" :duration="{ enter: 220, leave: 160 }">
          <div v-if="bizMenuOpen" class="bizmenu__panel" role="listbox" :aria-label="'切换业务'">
            <p class="bizmenu__panel-title">切换业务</p>
            <button
              v-for="item in bizMenuItems"
              :key="item.id"
              type="button"
              class="bizmenu__option"
              role="option"
              :aria-selected="item.id === currentBusiness"
              :class="{ 'bizmenu__option--active': item.id === currentBusiness }"
              @click="handleBizSelect(item.id)"
            >
              <span class="bizmenu__glyph" aria-hidden="true">{{ item.nameZh.charAt(0) }}</span>
              <span class="bizmenu__option-body">
                <span class="bizmenu__option-name">{{ item.nameZh }}</span>
                <span class="bizmenu__option-tagline">{{ item.tagline }}</span>
              </span>
              <span class="bizmenu__option-check" aria-hidden="true">{{
                item.id === currentBusiness ? '✓' : ''
              }}</span>
            </button>
          </div>
        </Transition>
        <p class="bizmenu__hint">{{ currentBusinessTagline }}</p>
      </div>

      <nav class="admin__nav" aria-label="管理导航">
        <span v-if="publicConfig.environment === 'staging'" class="env-flag" title="Staging 环境"
          >预发环境</span
        >
        <div v-for="group in navGroups" :key="group.title" class="admin__nav-group">
          <p class="admin__nav-title">{{ group.title }}</p>
          <RouterLink
            v-for="item in group.items"
            :key="item.label"
            v-slot="{ isActive, navigate }"
            :to="item.to ?? '/'"
            custom
          >
            <a
              class="admin__nav-item"
              :class="{
                'admin__nav-item--active': item.to !== undefined && isActive,
                'admin__nav-item--planned': item.planned,
              }"
              :href="item.to ?? '#'"
              :aria-disabled="item.planned || undefined"
              @click.prevent="item.planned || item.to === undefined ? null : navigate()"
            >
              {{ item.label }}
              <span v-if="item.planned" class="admin__nav-flag">规划中</span>
            </a>
          </RouterLink>
        </div>
      </nav>

      <div class="admin__sidebar-foot">
        <button
          type="button"
          class="admin__theme-toggle"
          :aria-label="currentTheme === 'dark' ? '切换到浅色主题' : '切换到深色主题'"
          @click="handleThemeToggle"
        >
          {{ currentTheme === 'dark' ? '☀️ 浅色' : '🌙 深色' }}
        </button>
        <button type="button" class="admin__logout" :disabled="loggingOut" @click="handleLogout">
          {{ loggingOut ? '退出中…' : '退出登录' }}
        </button>
        <code>v{{ APP_VERSION }}</code>
      </div>
    </aside>

    <div class="admin__main">
      <header class="admin__topbar">
        <button
          type="button"
          class="admin__menu"
          :aria-expanded="drawerOpen"
          aria-controls="admin-drawer"
          aria-label="打开导航菜单"
          @click="openDrawer"
        >
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path
              d="M2 4.5h14M2 9h14M2 13.5h14"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
            />
          </svg>
        </button>
        <select
          class="admin__business admin__business--bar"
          :value="currentBusiness"
          aria-label="切换业务"
          @change="
            selectBusiness(($event.target as HTMLSelectElement).value as typeof currentBusiness)
          "
        >
          <option value="platform">平台管理</option>
          <option v-for="business in bizMenuItems.slice(1)" :key="business.id" :value="business.id">
            {{ business.nameZh }}
          </option>
        </select>
        <h1 class="admin__heading">
          <slot name="heading">概览</slot>
        </h1>
        <div class="admin__topbar-meta">
          <!-- W1.1/Task A1：顶栏用户身份 chip（头像首字+昵称，与 Diagram 两面同构） -->
          <span
            v-if="adminStore.user"
            class="admin__who"
            :title="`角色：${adminStore.user.role ?? 'ADMIN'}`"
          >
            <span class="admin__who-avatar" aria-hidden="true">{{
              (adminStore.user.displayName || 'A').slice(0, 1)
            }}</span>
            <span class="admin__who-name">{{ adminStore.user.displayName }}</span>
          </span>
          <DsTag>{{ viteMode }}</DsTag>
        </div>
      </header>
      <main class="admin__content">
        <div class="admin__page">
          <slot />
        </div>
        <AdminRail class="admin__rail" />
      </main>
    </div>

    <!-- 移动端导航抽屉（§7）：当前业务菜单 + 业务切换 + 登出 -->
    <div v-if="drawerOpen" class="admin__scrim" @click="closeDrawer" />
    <div
      v-if="drawerOpen"
      id="admin-drawer"
      ref="drawerPanel"
      class="admin__drawer"
      role="dialog"
      aria-modal="true"
      aria-label="管理导航"
      tabindex="-1"
    >
      <div class="admin__drawer-head">
        <div class="admin__brand">
          <DsLogo :show-text="false" :size="22" inverted />
          <span class="admin__brand-name">DigitalScope</span>
          <span class="admin__brand-suffix">Admin</span>
        </div>
        <button
          type="button"
          class="admin__drawer-close"
          aria-label="关闭菜单"
          @click="closeDrawer"
        >
          ✕
        </button>
      </div>

      <label class="admin__business-label" for="admin-business-drawer">当前业务</label>
      <select
        id="admin-business-drawer"
        class="admin__business"
        :value="currentBusiness"
        @change="
          selectBusiness(($event.target as HTMLSelectElement).value as typeof currentBusiness)
        "
      >
        <option value="platform">平台管理</option>
        <option v-for="business in bizMenuItems.slice(1)" :key="business.id" :value="business.id">
          {{ business.nameZh }}
        </option>
      </select>

      <nav class="admin__drawer-nav" aria-label="管理导航" @click="onDrawerNavigate">
        <div v-for="group in navGroups" :key="group.title" class="admin__nav-group">
          <p class="admin__nav-title">{{ group.title }}</p>
          <RouterLink
            v-for="item in group.items"
            :key="item.label"
            v-slot="{ isActive, navigate }"
            :to="item.to ?? '/'"
            custom
          >
            <a
              class="admin__nav-item"
              :class="{ 'admin__nav-item--active': item.to !== undefined && isActive }"
              :href="item.to ?? '#'"
              @click.prevent="navigate()"
            >
              {{ item.label }}
            </a>
          </RouterLink>
        </div>
      </nav>

      <div class="admin__sidebar-foot">
        <button type="button" class="admin__logout" :disabled="loggingOut" @click="handleLogout">
          {{ loggingOut ? '退出中…' : '退出登录' }}
        </button>
        <code>v{{ APP_VERSION }}</code>
      </div>
    </div>
    <CommandPalette :state="palette" />
  </div>
</template>

<style scoped>
.admin {
  display: flex;
  min-height: 100dvh;
  position: relative;
}

/* 内容区环境层（用户指示：不要网格线，要背景元素）：
   点阵 + 双品牌光晕 + 角落刻度环装饰元素 */
.admin__stage {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background:
    radial-gradient(640px 280px at 68% -60px, rgb(36 86 230 / 7%), transparent 70%),
    radial-gradient(520px 240px at 8% 108%, rgb(124 92 255 / 5%), transparent 70%),
    radial-gradient(rgb(16 24 40 / 9%) 1px, transparent 1.5px);
  background-size:
    auto,
    auto,
    26px 26px;
  mask-image: linear-gradient(to bottom, rgb(0 0 0 / 0.85), rgb(0 0 0 / 0.4) 45%, rgb(0 0 0 / 0.7));
}

/* 背景装饰元素：右上角大刻度环 + 左下角同心弧（呼应品牌语言） */
.admin__stage::before,
.admin__stage::after {
  content: '';
  position: absolute;
  border-radius: 50%;
}

.admin__stage::before {
  top: -170px;
  right: -130px;
  width: 460px;
  height: 460px;
  border: 1.5px solid rgb(36 86 230 / 10%);
  box-shadow:
    inset 0 0 0 60px transparent,
    0 0 0 64px rgb(36 86 230 / 4%),
    0 0 0 128px rgb(36 86 230 / 2.5%);
}

.admin__stage::after {
  bottom: -190px;
  left: -150px;
  width: 420px;
  height: 420px;
  border: 1.5px dashed rgb(124 92 255 / 12%);
  box-shadow: 0 0 0 70px rgb(124 92 255 / 3%);
}

.admin > .admin__sidebar,
.admin > .admin__main {
  position: relative;
  z-index: 1;
}

.admin__sidebar {
  flex: none;
  width: 264px;
  display: flex;
  flex-direction: column;
  padding-inline: 8px;
  background-color: var(--ds-color-ink-950);
  color: rgba(255, 255, 255, 0.85);
  padding: 18px 14px;
}

.admin__brand {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 4px 8px 18px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.admin__brand-name {
  font-size: 14px;
  font-weight: 650;
  letter-spacing: -0.01em;
}

.admin__brand-suffix {
  font-family: var(--ds-font-mono);
  font-size: 10.5px;
  color: rgba(255, 255, 255, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 5px;
  padding: 1px 5px;
}

/* 业务切换器：侧栏顶部，桌面为业务入口的一部分 */
.admin__business-label {
  display: block;
  margin: 14px 0 5px;
  padding: 0 8px;
  font-size: 11px;
  font-weight: 550;
  letter-spacing: 0.06em;
  color: rgba(255, 255, 255, 0.4);
}

.admin__business {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 8px;
  background-color: rgba(255, 255, 255, 0.06);
  color: #fff;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
}

.admin__business:focus-visible {
  outline: 2px solid var(--ds-color-primary, #2456e6);
  outline-offset: 1px;
}

.admin__business option {
  color: #131b2c;
  background: #fff;
}

.admin__nav {
  flex: 1;
  padding-top: 18px;
  display: flex;
  flex-direction: column;
  gap: 22px;
  overflow-y: auto;
}

.admin__nav-title {
  font-size: 11px;
  font-weight: 550;
  letter-spacing: 0.06em;
  color: rgba(255, 255, 255, 0.4);
  padding: 0 8px 6px;
}

.admin__nav-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 8px;
  font-size: 13.5px;
  color: rgba(255, 255, 255, 0.78);
  position: relative;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

/* 激活项：左侧品牌渐变指示条 */
.admin__nav-item--active::before {
  content: '';
  position: absolute;
  left: -14px;
  top: 22%;
  bottom: 22%;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: linear-gradient(180deg, #4d7cff, var(--adm-accent-2, #7c5cff));
}

a.admin__nav-item:hover {
  background-color: rgba(255, 255, 255, 0.06);
  color: #fff;
}

.admin__nav-item--active {
  background-color: rgba(36, 86, 230, 0.28);
  color: #fff;
  font-weight: 600;
}

.admin__nav-item--planned {
  color: rgba(255, 255, 255, 0.38);
  cursor: default;
}

.admin__nav-item--planned:hover {
  background-color: transparent;
  color: rgba(255, 255, 255, 0.38);
}

.admin__nav-flag {
  font-size: 10.5px;
  color: rgba(255, 255, 255, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 5px;
  padding: 0 5px;
}

.admin__sidebar-foot {
  padding: 14px 8px 0;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.admin__sidebar-foot code {
  font-size: 11.5px;
  color: rgba(255, 255, 255, 0.45);
}

.admin__logout {
  display: block;
  width: 100%;
  margin-bottom: 8px;
  padding: 7px 8px;
  border: none;
  border-radius: 7px;
  background: none;
  color: rgba(255, 255, 255, 0.7);
  font-size: 12.5px;
  text-align: left;
  cursor: pointer;
}

.admin__logout:hover {
  background-color: rgba(255, 255, 255, 0.08);
  color: #fff;
}

.admin__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.admin__topbar {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 58px;
  padding: 0 28px;
  background-color: var(--ds-color-surface);
  border-bottom: 1px solid var(--ds-color-line);
}

.admin__menu {
  display: none;
  flex: none;
  width: 36px;
  height: 36px;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--ds-color-line);
  border-radius: 8px;
  background: transparent;
  color: var(--ds-color-text-secondary, #55565a);
  cursor: pointer;
}

.admin__business--bar {
  display: none;
  width: auto;
  flex: none;
  max-width: 150px;
  padding: 6px 8px;
  font-size: 12.5px;
  border-color: var(--ds-color-line);
  background-color: var(--ds-color-surface);
  color: var(--ds-color-text, #131b2c);
}

.admin__business--bar option {
  color: #131b2c;
  background: #fff;
}

.admin__heading {
  font-size: 15.5px;
  display: flex;
  align-items: center;
  gap: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 标题前业务色点（呼应品牌渐变） */
.admin__heading::before {
  content: '';
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: linear-gradient(135deg, #4d7cff, var(--adm-accent-2, #7c5cff));
  box-shadow: 0 0 0 3px rgb(36 86 230 / 12%);
}

.admin__topbar-meta {
  display: flex;
  gap: 8px;
  margin-left: auto;
  flex: none;
}

/* W1.1/Task A1：顶栏用户身份 chip（与 Diagram UserMenu 视觉同构） */
.admin__who {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 3px 10px 3px 3px;
  border: 1px solid var(--ds-color-line);
  border-radius: 999px;
  font-size: 12.5px;
  color: var(--ds-color-text);
}

.admin__who-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--ds-color-primary), #2fb3a0);
  color: #fff;
  font-size: 12px;
  font-weight: 600;
}

.admin__who-name {
  max-width: 110px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 550;
}

.admin__content {
  flex: 1;
  padding: 28px;
  width: 100%;
  min-width: 0;
  /* 全宽双栏（模板排版逻辑：主列 + 右侧信息栏），宽屏两侧不再空白 */
  display: flex;
  gap: 22px;
  align-items: flex-start;
}

.admin__page {
  flex: 1;
  min-width: 0;
  max-width: 1160px;
  /* 宽表在内容容器内横向滚动（§7），页面级不出横向滚动条 */
  overflow-x: auto;
}

.admin__rail {
  flex: none;
}

/* 窄于 1280px：信息栏收起，回到单列全宽 */
@media (max-width: 1279px) {
  .admin__rail {
    display: none;
  }
}

/* ---------------- 移动端抽屉 ---------------- */

.admin__scrim {
  position: fixed;
  inset: 0;
  background: rgb(9 11 16 / 0.55);
  z-index: 40;
}

.admin__drawer {
  position: fixed;
  top: 0;
  bottom: 0;
  left: 0;
  width: min(300px, 86vw);
  display: flex;
  flex-direction: column;
  background-color: var(--ds-color-ink-950);
  color: rgba(255, 255, 255, 0.85);
  padding: 16px 14px;
  z-index: 41;
  overflow-y: auto;
  box-shadow: 12px 0 40px rgb(0 0 0 / 0.35);
}

.admin__drawer:focus-visible {
  outline: 2px solid var(--ds-color-primary, #2456e6);
}

.admin__drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}

.admin__drawer-head .admin__brand {
  padding: 0;
  border-bottom: none;
}

.admin__drawer-close {
  flex: none;
  width: 34px;
  height: 34px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 8px;
  background: none;
  color: rgba(255, 255, 255, 0.75);
  font-size: 14px;
  cursor: pointer;
}

.admin__drawer-close:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
}

.admin__drawer-nav {
  flex: 1;
  padding-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* 抽屉打开时锁定页面滚动（body 类由 openDrawer/closeDrawer 维护） */
:global(body.admin-drawer-open) {
  overflow: hidden;
}

@media (max-width: 900px) {
  .admin__sidebar {
    display: none;
  }

  .admin__menu {
    display: inline-flex;
  }

  .admin__business--bar {
    display: block;
  }

  .admin__topbar {
    padding: 0 14px;
    gap: 8px;
  }

  .admin__topbar-meta {
    display: none;
  }

  .admin__content {
    padding: 16px 14px;
  }
}
</style>

<style scoped>
.env-flag {
  display: inline-block;
  margin-left: 10px;
  padding: 1px 8px;
  border-radius: 999px;
  background: #f59e0b;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.5px;
}
</style>
