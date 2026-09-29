import { createApiClient, ApiClientError } from '@digitalscopelab/api-client'

import { publicConfig } from '@/config'

/**
 * 统一 API 客户端：开发同源代理；生产来自 VITE_API_BASE_URL。
 *
 * B6 全局 401/403 拦截器：
 * - 401（会话过期/未登录）→ 带 redirect 跳登录页（仅在非登录页时——
 *   路由守卫的 /auth/me 401 属正常分支，已在登录页时不重复跳转）；
 * - 403（权限不足）→ 继续冒泡（页内已有语义化 403 展示，全局仅日志）。
 */

export const api = createApiClient({
  baseUrl: publicConfig.apiBaseUrl,
  onError(error) {
    if (error.status === 401) {
      // 延迟 import 避免循环依赖（router → api → router）
      void import('@/router').then(({ default: router }) => {
        const current = router.currentRoute.value
        if (current.name !== 'login') {
          void router.push({ name: 'login', query: { redirect: current.fullPath } })
        }
      })
      return true // 已全局处理（调用方静默）
    }
    if (error.status === 403) {
      console.warn('[api] 403:', error.message)
    }
    return false // 继续冒泡到页内 catch
  },
})

export { ApiClientError }
