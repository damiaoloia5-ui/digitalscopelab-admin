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
   * 账号（用户名）+ 密码登录（AUTH-V2 〇-0：后台唯一登录入口）。
   * 服务端契约：POST /api/v1/auth/username/login（argon2id + LoginGuard +
   * 会话轮换）。scope='admin'：服务端强制 ADMIN 角色——普通用户账号
   * 仅可登录前台，后台门口即拒绝（403 该账号不是管理员）。
   */
  async function loginByPassword(username: string, password: string): Promise<void> {
    const data = await api.post<AuthSessionData>('/api/v1/auth/username/login', {
      username,
      password,
      scope: 'admin',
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
