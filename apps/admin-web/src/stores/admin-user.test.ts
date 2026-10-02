import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useAdminUserStore } from './admin-user'

/** AUTH-V2 〇-0：账号（用户名）+密码登录 store 契约（POST /api/v1/auth/username/login） */

vi.mock('@/api', () => ({
  api: {
    post: vi.fn(),
    get: vi.fn(),
  },
}))

import { api } from '@/api'

const postMock = vi.mocked(api.post)

describe('useAdminUserStore.loginByPassword', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    postMock.mockReset()
  })

  it('以 {username, password} 调用 /api/v1/auth/username/login 并写入 user', async () => {
    postMock.mockResolvedValue({
      user: { id: 'u1', role: 'ADMIN' },
      identities: [],
    } as never)
    const store = useAdminUserStore()

    await store.loginByPassword('admin', 'a'.repeat(12))

    expect(postMock).toHaveBeenCalledExactlyOnceWith('/api/v1/auth/username/login', {
      username: 'admin',
      password: 'a'.repeat(12),
      scope: 'admin',
    })
    expect(store.user?.id).toBe('u1')
    expect(store.isAdmin).toBe(true)
  })

  it('非 ADMIN 用户登录后 isAdmin 为 false（页面据此拒绝进入）', async () => {
    postMock.mockResolvedValue({
      user: { id: 'u2', role: 'USER' },
      identities: [],
    } as never)
    const store = useAdminUserStore()

    await store.loginByPassword('someone', 'a'.repeat(12))

    expect(store.isAdmin).toBe(false)
  })

  it('错误响应原样抛出（服务端统一文案：用户名或密码不正确 / 失败次数过多）', async () => {
    postMock.mockRejectedValue(new Error('用户名或密码不正确'))
    const store = useAdminUserStore()

    await expect(store.loginByPassword('admin', 'wrong-password')).rejects.toThrow(
      '用户名或密码不正确',
    )
    expect(store.user).toBeNull()
  })
})

describe('useAdminUserStore.logout（F-7：清除 stale user）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    postMock.mockReset()
  })

  it('登出后 user 清空，isAdmin 不再残留 true', async () => {
    postMock.mockResolvedValue({
      user: { id: 'u1', role: 'ADMIN' },
      identities: [],
    } as never)
    const store = useAdminUserStore()
    await store.loginByPassword('admin', 'a'.repeat(12))
    expect(store.isAdmin).toBe(true)

    postMock.mockClear()
    postMock.mockResolvedValue({} as never)
    await store.logout()

    expect(postMock).toHaveBeenCalledExactlyOnceWith('/api/v1/auth/logout')
    expect(store.user).toBeNull()
    expect(store.isAdmin).toBe(false)
  })
})
