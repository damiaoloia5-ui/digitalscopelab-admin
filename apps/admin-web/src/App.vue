<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'

import { DsRouteProgress } from '@digitalscopelab/ui'

import { useAdminUserStore } from '@/stores/admin-user'
import { applyTheme, detectPreferredTheme } from '@/composables/use-theme'

/**
 * B6 多 tab 会话同步：storage 事件跨 tab 广播。
 * 任一 tab 登出（写 dsl-admin-session）→ 其他 tab 清 user 态并跳登录，
 * 消除 stale isAdmin 残留窗口（F-7 的跨 tab 补全）。
 */
const adminStore = useAdminUserStore()

function onStorageEvent(event: StorageEvent): void {
  if (event.key !== 'dsl-admin-session' || event.newValue === null) return
  adminStore.user = null
  void import('@/router').then(({ default: router }) => {
    if (router.currentRoute.value.name !== 'login') {
      void router.push({ name: 'login' })
    }
  })
}

onMounted(() => {
  applyTheme(detectPreferredTheme())
  window.addEventListener('storage', onStorageEvent)
})
onBeforeUnmount(() => {
  window.removeEventListener('storage', onStorageEvent)
})
</script>

<template>
  <DsRouteProgress />
  <RouterView v-slot="{ Component, route }">
    <!-- 白屏修复（人工查验 #5 二轮，根因闭环）：mode="out-in" 在本应用组件形态下
         死锁——离场后新页永不进场（实测 #app 仅剩空注释节点；去 mode/去 Transition
         均 60ms 正常，唯 out-in 必挂）。改为「进场动画」模式：旧页瞬时卸载、
         新页 180ms 上浮淡入（admin-theme.css 仅保留 enter 相位），观感保留、
         死锁面归零 -->
    <Transition name="page">
      <component :is="Component" :key="route.path" />
    </Transition>
  </RouterView>
</template>
