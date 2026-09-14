import { describe, expect, it } from 'vitest'

import { resolveLoginRedirect } from './login-redirect'

describe('resolveLoginRedirect（RC05-J：登录跳转仅接受站内路径）', () => {
  it('接受普通站内路径与查询串', () => {
    expect(resolveLoginRedirect('/')).toBe('/')
    expect(resolveLoginRedirect('/blog/posts')).toBe('/blog/posts')
    expect(resolveLoginRedirect('/diagram/projects?tab=all')).toBe('/diagram/projects?tab=all')
  })

  it('拒绝协议相对与外部目标（open redirect 防护）', () => {
    expect(resolveLoginRedirect('//evil.com')).toBe('/')
    expect(resolveLoginRedirect('//evil.com/admin')).toBe('/')
    expect(resolveLoginRedirect('/\\evil.com')).toBe('/')
    expect(resolveLoginRedirect('https://evil.com')).toBe('/')
    expect(resolveLoginRedirect('http://evil.com')).toBe('/')
    expect(resolveLoginRedirect('javascript:alert(1)')).toBe('/')
  })

  it('拒绝缺失/非字符串/相对目标，回退首页', () => {
    expect(resolveLoginRedirect(undefined)).toBe('/')
    expect(resolveLoginRedirect(null)).toBe('/')
    expect(resolveLoginRedirect(123)).toBe('/')
    expect(resolveLoginRedirect('')).toBe('/')
    expect(resolveLoginRedirect('blog/posts')).toBe('/')
  })
})
