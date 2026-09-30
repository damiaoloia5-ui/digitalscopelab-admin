<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'

import { ApiClientError } from '@digitalscopelab/api-client'
import type { AdminSystemData } from '@digitalscopelab/types'

import { getSystemStatus } from '@/api/platform'
import { businesses, type BusinessId } from '@/registry/navigation'

/**
 * 全局右侧信息栏（视觉填充轮）：所有后台页面共享。
 * 数据全部真实——系统状态来自 /admin/system（失败静默收起该卡），
 * 快捷导航来自业务注册表；禁止占位假数据。
 */

const route = useRoute()
const system = ref<AdminSystemData | null>(null)
const now = new Date()
const time = ref(formatClock())

let timer: number | undefined

function formatClock(): string {
  return new Date().toLocaleTimeString('zh-CN', { hour12: false })
}

function formatUptime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h${Math.floor((seconds % 3600) / 60)}m`
  return `${Math.floor(seconds / 86400)}d${Math.floor((seconds % 86400) / 3600)}h`
}

function isCurrent(id: BusinessId): boolean {
  return route.path === '/' ? id === 'platform' : route.path.startsWith(`/${id}`)
}

onMounted(() => {
  timer = window.setInterval(() => {
    time.value = formatClock()
  }, 1000)
  getSystemStatus()
    .then((data) => {
      system.value = data
    })
    .catch((thrown) => {
      if (!(thrown instanceof ApiClientError && thrown.status === 403)) return
      // 403 由全局拦截跳登录；其余错误仅收起系统卡
    })
})

onBeforeUnmount(() => {
  if (timer !== undefined) window.clearInterval(timer)
})
</script>

<template>
  <aside class="rail" aria-label="信息栏">
    <!-- 系统状态（真实 /admin/system 数据；不可用时整卡收起） -->
    <section v-if="system !== null" class="rail__card adm-rise-in" style="--i: 0">
      <p class="rail__label">系统状态</p>
      <ul class="rail__sys">
        <li>
          <span>API 版本</span><b>v{{ system.version }}</b>
        </li>
        <li>
          <span>环境</span><b class="rail__env">{{ system.environment }}</b>
        </li>
        <li>
          <span>Node</span><b>{{ system.nodeVersion }}</b>
        </li>
        <li>
          <span>运行时长</span><b>{{ formatUptime(system.uptimeSeconds) }}</b>
        </li>
        <li>
          <span>内存</span><b>{{ system.memory.heapUsedMb }} MB</b>
        </li>
        <li>
          <span>数据库</span>
          <b :class="system.database.status === 'up' ? 'rail__up' : 'rail__down'">
            {{ system.database.status === 'up' ? '正常' : '不可用' }}
          </b>
        </li>
      </ul>
      <p class="rail__clock mono">{{ time }}</p>
    </section>

    <!-- 快捷业务导航（注册表真实入口） -->
    <section class="rail__card adm-rise-in" style="--i: 1">
      <p class="rail__label">快捷切换</p>
      <nav class="rail__nav">
        <RouterLink
          v-for="business in businesses"
          :key="business.id"
          :to="business.landing"
          class="rail__link"
          :class="{ 'rail__link--active': isCurrent(business.id) }"
        >
          <span class="rail__dot" aria-hidden="true" />
          {{ business.name }}
        </RouterLink>
      </nav>
    </section>

    <!-- 装饰刻度环（呼应品牌语言，纯背景元素） -->
    <div class="rail__deco" aria-hidden="true">
      <svg viewBox="0 0 120 120" fill="none">
        <circle cx="60" cy="60" r="46" stroke="currentColor" stroke-width="1" opacity="0.35" />
        <circle
          cx="60"
          cy="60"
          r="30"
          stroke="currentColor"
          stroke-width="1.2"
          stroke-dasharray="3 6"
          opacity="0.5"
        />
        <circle cx="60" cy="60" r="14" stroke="currentColor" stroke-width="1.4" opacity="0.6" />
        <path
          d="M60 6v14M60 100v14M6 60h14M100 60h14"
          stroke="currentColor"
          stroke-width="1.2"
          opacity="0.5"
        />
      </svg>
    </div>
  </aside>
</template>

<style scoped>
.rail {
  width: 248px;
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 14px;
  position: sticky;
  top: 74px;
  align-self: flex-start;
}

.rail__card {
  border: 1px solid var(--ds-color-line);
  border-radius: 14px;
  background-color: var(--ds-color-surface);
  box-shadow: var(--adm-shadow-card, var(--ds-shadow-sm));
  padding: 14px 16px;
  position: relative;
  overflow: hidden;
}

.rail__label {
  margin: 0 0 10px;
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ds-color-text-muted);
}

.rail__sys {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 7px;
  font-size: 12.5px;
}

.rail__sys li {
  display: flex;
  justify-content: space-between;
  gap: 10px;
}

.rail__sys span {
  color: var(--ds-color-text-muted);
}

.rail__sys b {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.rail__env {
  color: var(--ds-color-primary);
}

.rail__up {
  color: var(--ds-color-teal, #0e9f6e);
}

.rail__down {
  color: #b42318;
}

.rail__clock {
  margin: 10px 0 0;
  padding-top: 9px;
  border-top: 1px dashed var(--ds-color-line);
  font-size: 12px;
  color: var(--ds-color-text-muted);
  font-variant-numeric: tabular-nums;
}

.mono {
  font-family: var(--ds-font-mono, ui-monospace, monospace);
}

.rail__nav {
  display: grid;
  gap: 2px;
}

.rail__link {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 9px;
  border-radius: 8px;
  font-size: 13px;
  color: var(--ds-color-text-secondary);
  text-decoration: none;
  transition:
    background-color 0.14s var(--adm-ease-out, ease),
    color 0.14s var(--adm-ease-out, ease);
}

.rail__link:hover {
  background-color: rgb(36 86 230 / 5%);
  color: var(--ds-color-primary-strong);
}

.rail__link--active {
  background-color: rgb(36 86 230 / 9%);
  color: var(--ds-color-primary-strong);
  font-weight: 620;
}

.rail__dot {
  flex: none;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--ds-color-text-muted);
  transition: background 0.14s ease;
}

.rail__link--active .rail__dot {
  background: linear-gradient(135deg, #4d7cff, #7c5cff);
}

.rail__deco {
  margin-top: 4px;
  color: var(--ds-color-primary, #2456e6);
  opacity: 0.16;
  width: 120px;
  justify-self: center;
}
</style>
