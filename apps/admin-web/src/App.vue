<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'

import { DsRouteProgress } from '@digitalscopelab/ui'

import { useAdminUserStore } from '@/stores/admin-user'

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
  window.addEventListener('storage', onStorageEvent)
})
onBeforeUnmount(() => {
  window.removeEventListener('storage', onStorageEvent)
})
</script>

<template>
  <DsRouteProgress />
  <RouterView v-slot="{ Component }">
    <Transition name="page" mode="out-in">
      <component :is="Component" />
    </Transition>
  </RouterView>
</template>
