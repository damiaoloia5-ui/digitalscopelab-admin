import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import type { AuthSessionData, PublicUser } from '@digitalscopelab/types'

import { api } from '@/api'

/** 管理后台会话状态（复用统一账户体系，ADMIN 角色方可进入） */

export const useAdminUserStore = defineStore('admin-user', () => {
  const user = ref<PublicUser | null>(null)
  const initialized = ref(false)

  const isAdmin = computed(() => user.value?.role === 'ADMIN')

  async function fetchMe(): Promise<void> {
    try {
      const data = await api.get<AuthSessionData>('/api/v1/auth/me')
      user.value = data.user
    } catch {
      user.value = null
    } finally {
      initialized.value = true
    }
  }

  /**
   * 手机号 + 密码登录（RC05：Admin 唯一登录入口）。
   * 服务端契约已存在：POST /api/v1/auth/password/login（argon2id +
   * PersistentLoginGuard + 会话轮换），前端仅改调既有端点。
   * SMS 通道保留在 API 侧 dormant，不在后台暴露入口。
   */
  async function loginByPassword(phone: string, password: string): Promise<void> {
    const data = await api.post<AuthSessionData>('/api/v1/auth/password/login', {
      phone,
      password,
    })
    user.value = data.user
  }

  async function logout(): Promise<void> {
    await api.post('/api/v1/auth/logout')
    // F-7（B0 小修）：服务端会话销毁后必须清本地态，否则 user 残留
    // stale ADMIN 身份（isAdmin 在本次 SPA 生命周期内持续为 true）。
    user.value = null
    // B6 多 tab 同步：storage 广播——其他 tab 的同 store 实例收空 user
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('dsl-admin-session', JSON.stringify({ logoutAt: Date.now() }))
    }
  }

  return { user, initialized, isAdmin, fetchMe, loginByPassword, logout }
})
