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
   * AUTH-V2 A2/A5：连续失败 ≥3 次须附带图形验证码；绑邮箱管理员的陌生设备
   * 登录会收到 401 deviceChallenge（details.deviceChallenge/maskedEmail），
   * 由页面切换到设备验证步骤（verifyDeviceLogin）。
   */
  async function loginByPassword(
    username: string,
    password: string,
    captcha?: { id?: string; answer?: string },
  ): Promise<void> {
    const body: Record<string, unknown> = { username, password, scope: 'admin' }
    if (captcha?.id !== undefined && captcha?.answer !== undefined && captcha.answer.length > 0) {
      body.captcha = { id: captcha.id, answer: captcha.answer }
    }
    const data = await api.post<AuthSessionData>('/api/v1/auth/username/login', body)
    user.value = data.user
  }

  /** AUTH-V2 A5：陌生设备二次验证完成（复核密码 + DEVICE 用途邮箱码 → 会话 + 受信设备） */
  async function verifyDeviceLogin(
    username: string,
    password: string,
    code: string,
    captcha?: { id?: string; answer?: string },
  ): Promise<void> {
    const body: Record<string, unknown> = { username, password, code }
    if (captcha?.id !== undefined && captcha?.answer !== undefined && captcha.answer.length > 0) {
      body.captcha = { id: captcha.id, answer: captcha.answer }
    }
    const data = await api.post<AuthSessionData>('/api/v1/auth/admin/device-verify', body)
    user.value = data.user
  }

  /**
   * 登出（W1.1/C10 · P-A1 纪律）：服务端会话销毁失败（网络/会话已过期 401）
   * 不得阻塞本地清理与跳转——请求吞错（评审实测：api.post 抛错时旧实现
   * 直接中断，用户无法登出）。Cookie 随过期自然失效，孤儿会话按 TTL 回收。
   */
  async function logout(): Promise<void> {
    try {
      await api.post('/api/v1/auth/logout')
    } catch {
      /* 服务端不可达或会话已失效：本地态照清、广播照发 */
    }
    // F-7（B0 小修）：服务端会话销毁后必须清本地态，否则 user 残留
    // stale ADMIN 身份（isAdmin 在本次 SPA 生命周期内持续为 true）。
    user.value = null
    // B6 多 tab 同步：storage 广播——其他 tab 的同 store 实例收空 user
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('dsl-admin-session', JSON.stringify({ logoutAt: Date.now() }))
    }
  }

  return {
    user,
    initialized,
    isAdmin,
    fetchMe,
    loginByPassword,
    verifyDeviceLogin,
    logout,
  }
})
