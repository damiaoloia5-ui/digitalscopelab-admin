import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  businessForPath,
  buildNavGroups,
  businesses,
  getBusiness,
  loadPersistedBusiness,
  persistBusiness,
} from './navigation'

/**
 * Round-2 §3–§7：业务切换信息架构。
 * - 侧边栏一次只渲染当前业务分组（不同时展开所有业务）
 * - URL 权威：路由前缀 → 业务（深链/刷新还原）
 * - localStorage 仅记忆最后选择（安全 UI 态）
 */

const storage = new Map<string, string>()

beforeEach(() => {
  storage.clear()
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => void storage.set(key, value),
    },
  })
})

describe('business registry', () => {
  it('exposes Platform + all registered products', () => {
    expect(businesses.map((business) => business.id)).toEqual([
      'platform',
      'diagram',
      'intelligence',
      'blog',
      'open',
      'main',
      'tools',
    ])
  })

  it('each business has a landing route inside its own namespace', () => {
    for (const business of businesses) {
      if (business.id === 'platform') continue
      expect(business.landing.startsWith(business.routeBase)).toBe(true)
    }
  })
})

describe('businessForPath（URL 权威）', () => {
  it('maps product namespaces to their business', () => {
    expect(businessForPath('/diagram/projects')).toBe('diagram')
    expect(businessForPath('/intelligence')).toBe('intelligence')
    expect(businessForPath('/blog/posts/123')).toBe('blog')
    expect(businessForPath('/open/projects/abc')).toBe('open')
    expect(businessForPath('/main/services')).toBe('main')
    expect(businessForPath('/tools/usage')).toBe('tools')
  })

  it('maps platform routes to platform (deep links survive)', () => {
    expect(businessForPath('/')).toBe('platform')
    expect(businessForPath('/users')).toBe('platform')
    expect(businessForPath('/audit')).toBe('platform')
    expect(businessForPath('/settings')).toBe('platform')
    expect(businessForPath('/system/monitoring')).toBe('platform')
  })

  it('does not confuse /tools with /toolkit-like prefixes', () => {
    expect(businessForPath('/toolshed')).toBe('platform')
  })
})

describe('buildNavGroups（§4 只显示当前业务）', () => {
  it('renders only the selected business groups', () => {
    const blogGroups = buildNavGroups('blog')
    expect(blogGroups.length).toBe(1)
    const labels = blogGroups[0]?.items.map((item) => item.label) ?? []
    expect(labels).toContain('文章')
    expect(labels).not.toContain('项目') // Diagram 项
    expect(labels).not.toContain('用户') // Platform 项
  })

  it('platform group carries platform menus only', () => {
    const labels = buildNavGroups('platform')[0]?.items.map((item) => item.label) ?? []
    expect(labels).toEqual(['概览', '用户', '审计日志', '监控', '平台设置'])
  })

  it('tools business exposes its real pages', () => {
    const labels = buildNavGroups('tools')[0]?.items.map((item) => item.label) ?? []
    expect(labels).toEqual(['总览', '工具用量', '错误统计'])
  })
})

describe('persistence（§6 最后选择记忆）', () => {
  it('round-trips a valid business id', () => {
    persistBusiness('tools')
    expect(loadPersistedBusiness()).toBe('tools')
  })

  it('rejects unknown values', () => {
    persistBusiness('yanxi' as never) // 未注册业务（§39：暂不接入）
    expect(loadPersistedBusiness()).toBeNull()
  })

  it('survives storage failures silently', () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => {
          throw new Error('unavailable')
        },
        setItem: () => {
          throw new Error('unavailable')
        },
      },
    })
    expect(loadPersistedBusiness()).toBeNull()
    expect(() => persistBusiness('blog')).not.toThrow()
  })
})

describe('getBusiness fallback', () => {
  it('falls back to platform for unknown ids', () => {
    expect(getBusiness('nope' as never).id).toBe('platform')
  })
})
