import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import {
  businessForPath,
  getBusiness,
  loadPersistedBusiness,
  persistBusiness,
  type BusinessId,
} from '@/registry/navigation'

/**
 * 业务上下文（Round-2 §6）：URL 权威——路由前缀决定当前业务；
 * localStorage 只记忆最后一次显式选择，且仅在「会话首次落在平台根路径 /」时
 * 用于恢复上次工作业务（一次 replace，之后完全由 URL 驱动）。
 * 模块级单例：所有页面共享同一业务态，路由切换不重置。
 */

const current = ref<BusinessId>('platform')
let resumeHandled = false

export function useBusiness() {
  const route = useRoute()
  const router = useRouter()

  if (!resumeHandled) {
    resumeHandled = true
    if (route.path === '/') {
      const persisted = loadPersistedBusiness()
      if (persisted !== null && persisted !== 'platform') {
        current.value = persisted
        void router.replace(getBusiness(persisted).landing)
      }
    }
  }

  watch(
    () => route.path,
    (path) => {
      current.value = businessForPath(path)
    },
    { immediate: true },
  )

  /** 用户显式切换业务：记忆选择并导航到该业务落地路由 */
  function selectBusiness(id: BusinessId): void {
    persistBusiness(id)
    if (id !== businessForPath(route.path)) {
      void router.push(getBusiness(id).landing)
    }
  }

  return { currentBusiness: current, selectBusiness }
}
